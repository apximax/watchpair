import workletUrl from './pcmPlayer.worklet.ts?worker&url'

export interface AppAudioTrack {
  track: MediaStreamTrack
  detail: string
}

/**
 * Per-app audio (spike for #27): starts the native capture for the selected source and turns
 * its PCM into a MediaStreamTrack. Stopping the track stops only its own capture, so a preview
 * and a live share can each have one.
 */
export async function startAppAudio(): Promise<AppAudioTrack> {
  const api = window.watchpair.appAudio
  const { id, sampleRate, detail } = await api.start()
  const context = new AudioContext({ sampleRate, latencyHint: 'interactive' })
  try {
    await context.audioWorklet.addModule(workletUrl)
  } catch (error) {
    void api.stop(id)
    void context.close()
    throw error
  }
  const player = new AudioWorkletNode(context, 'pcm-player', {
    numberOfInputs: 0,
    outputChannelCount: [2],
  })
  const destination = context.createMediaStreamDestination()
  destination.channelCount = 2
  player.connect(destination)
  player.port.onmessage = (event) => console.debug('[appAudio]', event.data)

  const unsubscribe = api.onData(id, (samples) =>
    player.port.postMessage(samples, [samples.buffer]),
  )
  const [track] = destination.stream.getAudioTracks()
  if (!track) {
    unsubscribe()
    void api.stop(id)
    void context.close()
    throw new Error('No audio track')
  }

  const stopTrack = track.stop.bind(track)
  let stopped = false
  track.stop = () => {
    stopTrack()
    if (stopped) return
    stopped = true
    unsubscribe()
    void api.stop(id)
    void context.close()
  }
  console.info('[appAudio]', detail)
  return { track, detail }
}
