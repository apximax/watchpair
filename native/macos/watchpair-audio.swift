// watchpair-audio: captures the audio of chosen apps on macOS 14.2+ with a CoreAudio process tap.
// Spike for #27. Based on the approach of AudioTee (MIT, github.com/makeusabrew/audiotee).
//
//   watchpair-audio list                         JSON of the processes CoreAudio knows
//   watchpair-audio capture --window <id>        only the app that owns this CGWindowID
//   watchpair-audio capture --exclude <b1,b2>    everything except apps with these bundle ids
//
// capture writes interleaved Float32 stereo PCM to stdout and JSON lines to stderr
// ({"type":"format",...} first). It follows processes that appear later (Chrome / Electron
// helpers, a voice call that starts later) by updating the tap. It exits when stdin closes.

import AppKit
import AudioToolbox
import CoreAudio
import CoreGraphics
import Foundation

// MARK: - Output

func log(_ type: String, _ fields: [String: Any] = [:]) {
  var object = fields
  object["type"] = type
  if let data = try? JSONSerialization.data(withJSONObject: object) {
    FileHandle.standardError.write(data)
    FileHandle.standardError.write(Data([0x0a]))
  }
}

func fail(_ message: String, _ status: OSStatus = 0) -> Never {
  log("error", ["message": message, "status": Int(status)])
  exit(1)
}

// MARK: - CoreAudio helpers

func address(_ selector: AudioObjectPropertySelector) -> AudioObjectPropertyAddress {
  AudioObjectPropertyAddress(
    mSelector: selector, mScope: kAudioObjectPropertyScopeGlobal,
    mElement: kAudioObjectPropertyElementMain)
}

func processObjects() -> [AudioObjectID] {
  var addr = address(kAudioHardwarePropertyProcessObjectList)
  var size: UInt32 = 0
  guard
    AudioObjectGetPropertyDataSize(AudioObjectID(kAudioObjectSystemObject), &addr, 0, nil, &size)
      == noErr
  else { return [] }
  var ids = [AudioObjectID](repeating: 0, count: Int(size) / MemoryLayout<AudioObjectID>.size)
  guard
    AudioObjectGetPropertyData(AudioObjectID(kAudioObjectSystemObject), &addr, 0, nil, &size, &ids)
      == noErr
  else { return [] }
  return ids
}

func processPID(_ object: AudioObjectID) -> pid_t {
  var addr = address(kAudioProcessPropertyPID)
  var pid: pid_t = -1
  var size = UInt32(MemoryLayout<pid_t>.size)
  AudioObjectGetPropertyData(object, &addr, 0, nil, &size, &pid)
  return pid
}

func processBundleID(_ object: AudioObjectID) -> String {
  var addr = address(kAudioProcessPropertyBundleID)
  var value: Unmanaged<CFString>?
  var size = UInt32(MemoryLayout<Unmanaged<CFString>?>.size)
  guard AudioObjectGetPropertyData(object, &addr, 0, nil, &size, &value) == noErr,
    let string = value?.takeRetainedValue()
  else { return "" }
  return string as String
}

func processIsRunningOutput(_ object: AudioObjectID) -> Bool {
  var addr = address(kAudioProcessPropertyIsRunningOutput)
  var value: UInt32 = 0
  var size = UInt32(MemoryLayout<UInt32>.size)
  AudioObjectGetPropertyData(object, &addr, 0, nil, &size, &value)
  return value != 0
}

// MARK: - Process ownership

/// The app responsible for a process (Chrome for its helpers, Safari for WebKit's GPU process).
/// Private libsystem call, used by Activity Monitor; falls back to the pid itself.
typealias ResponsibleFn = @convention(c) (pid_t) -> pid_t
let responsibleFn: ResponsibleFn? = {
  guard let symbol = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "responsibility_get_pid_responsible_for_pid")
  else { return nil }
  return unsafeBitCast(symbol, to: ResponsibleFn.self)
}()

func responsiblePID(_ pid: pid_t) -> pid_t {
  guard let fn = responsibleFn else { return pid }
  let result = fn(pid)
  return result > 0 ? result : pid
}

func parentPIDs() -> [pid_t: pid_t] {
  var mib: [Int32] = [CTL_KERN, KERN_PROC, KERN_PROC_ALL, 0]
  var size = 0
  guard sysctl(&mib, 4, nil, &size, nil, 0) == 0 else { return [:] }
  let count = size / MemoryLayout<kinfo_proc>.stride
  var procs = [kinfo_proc](repeating: kinfo_proc(), count: count + 16)
  size = procs.count * MemoryLayout<kinfo_proc>.stride
  guard sysctl(&mib, 4, &procs, &size, nil, 0) == 0 else { return [:] }
  var result: [pid_t: pid_t] = [:]
  for proc in procs.prefix(size / MemoryLayout<kinfo_proc>.stride) {
    result[proc.kp_proc.p_pid] = proc.kp_eproc.e_ppid
  }
  return result
}

/// True if `pid` is `root` or descends from it.
func descends(_ pid: pid_t, from root: pid_t, _ parents: [pid_t: pid_t]) -> Bool {
  var current = pid
  for _ in 0..<64 {
    if current == root { return true }
    guard let parent = parents[current], parent > 1, parent != current else { return false }
    current = parent
  }
  return false
}

func bundleID(ofPID pid: pid_t) -> String {
  NSRunningApplication(processIdentifier: pid)?.bundleIdentifier ?? ""
}

func matchesBundle(_ id: String, _ prefixes: [String]) -> Bool {
  !id.isEmpty && prefixes.contains { id == $0 || id.hasPrefix($0 + ".") }
}

/// Owner pid of a CGWindowID (no Screen Recording permission needed for the owner pid).
func windowOwnerPID(_ windowID: CGWindowID) -> pid_t? {
  guard
    let info = CGWindowListCopyWindowInfo(.optionIncludingWindow, windowID) as? [[String: Any]],
    let first = info.first, let pid = first[kCGWindowOwnerPID as String] as? Int
  else { return nil }
  return pid_t(pid)
}

// MARK: - Selection

enum Selection {
  /// Only processes of the app that owns this pid (its tree, or it is their responsible app).
  case include(root: pid_t)
  /// Everything except processes of apps with these bundle ids (or their helpers).
  case exclude(bundles: [String])
}

struct Match {
  let objects: [AudioObjectID]
  let pids: [pid_t]
}

func select(_ selection: Selection) -> Match {
  let parents = parentPIDs()
  var objects: [AudioObjectID] = []
  var pids: [pid_t] = []
  for object in processObjects() {
    let pid = processPID(object)
    guard pid > 0 else { continue }
    let owner = responsiblePID(pid)
    let hit: Bool
    switch selection {
    case .include(let root):
      hit = owner == root || descends(pid, from: root, parents)
    case .exclude(let bundles):
      hit =
        matchesBundle(processBundleID(object), bundles)
        || matchesBundle(bundleID(ofPID: owner), bundles)
    }
    if hit {
      objects.append(object)
      pids.append(pid)
    }
  }
  return Match(objects: objects, pids: pids)
}

// MARK: - list

func runList() {
  var rows: [[String: Any]] = []
  for object in processObjects() {
    let pid = processPID(object)
    let owner = responsiblePID(pid)
    rows.append([
      "pid": Int(pid), "bundleId": processBundleID(object), "output": processIsRunningOutput(object),
      "responsiblePid": Int(owner), "responsibleBundleId": bundleID(ofPID: owner),
    ])
  }
  let data = try! JSONSerialization.data(withJSONObject: rows, options: [.prettyPrinted])
  FileHandle.standardOutput.write(data)
  FileHandle.standardOutput.write(Data([0x0a]))
}

// MARK: - capture

final class Capture {
  let selection: Selection
  var tapID = AudioObjectID(kAudioObjectUnknown)
  var aggregateID = AudioObjectID(kAudioObjectUnknown)
  var procID: AudioDeviceIOProcID?
  var current: [AudioObjectID] = []
  let queue = DispatchQueue(label: "watchpair-audio.io", qos: .userInteractive)
  var scratch: [Float] = []

  init(_ selection: Selection) { self.selection = selection }

  func description(for objects: [AudioObjectID]) -> CATapDescription {
    let description = CATapDescription()
    description.name = "watchpair"
    description.processes = objects
    description.isPrivate = true
    description.muteBehavior = .unmuted
    description.isMixdown = true
    description.isMono = false
    if case .exclude = selection { description.isExclusive = true } else { description.isExclusive = false }
    description.deviceUID = nil
    description.stream = 0
    return description
  }

  func start() {
    let match = select(selection)
    current = match.objects
    let description = description(for: current)
    var status = AudioHardwareCreateProcessTap(description, &tapID)
    guard status == noErr else { fail("AudioHardwareCreateProcessTap failed", status) }

    let tapUID = description.uuid.uuidString
    let aggregate: [String: Any] = [
      kAudioAggregateDeviceNameKey: "watchpair-tap",
      kAudioAggregateDeviceUIDKey: UUID().uuidString,
      kAudioAggregateDeviceIsPrivateKey: true,
      kAudioAggregateDeviceIsStackedKey: false,
      kAudioAggregateDeviceTapAutoStartKey: true,
      kAudioAggregateDeviceSubDeviceListKey: [] as [Any],
      kAudioAggregateDeviceTapListKey: [
        [kAudioSubTapUIDKey: tapUID, kAudioSubTapDriftCompensationKey: true]
      ],
    ]
    status = AudioHardwareCreateAggregateDevice(aggregate as CFDictionary, &aggregateID)
    guard status == noErr else { fail("AudioHardwareCreateAggregateDevice failed", status) }

    var formatAddr = address(kAudioTapPropertyFormat)
    var format = AudioStreamBasicDescription()
    var size = UInt32(MemoryLayout<AudioStreamBasicDescription>.size)
    status = AudioObjectGetPropertyData(tapID, &formatAddr, 0, nil, &size, &format)
    guard status == noErr else { fail("Reading the tap format failed", status) }
    let isFloat = format.mFormatFlags & kAudioFormatFlagIsFloat != 0
    let nonInterleaved = format.mFormatFlags & kAudioFormatFlagIsNonInterleaved != 0
    guard isFloat, format.mBitsPerChannel == 32 else { fail("Unexpected tap format") }
    log(
      "format",
      [
        "sampleRate": format.mSampleRate, "channels": Int(format.mChannelsPerFrame),
        "nonInterleaved": nonInterleaved,
      ])
    log("processes", ["pids": match.pids.map(Int.init)])

    status = AudioDeviceCreateIOProcIDWithBlock(&procID, aggregateID, queue) {
      [weak self] _, inputData, _, _, _ in
      self?.write(inputData)
    }
    guard status == noErr else { fail("AudioDeviceCreateIOProcIDWithBlock failed", status) }
    status = AudioDeviceStart(aggregateID, procID)
    guard status == noErr else { fail("AudioDeviceStart failed", status) }

    watchProcesses()
    log("started")
  }

  /// Writes the buffers as interleaved stereo Float32 to stdout.
  func write(_ inputData: UnsafePointer<AudioBufferList>) {
    let buffers = UnsafeMutableAudioBufferListPointer(UnsafeMutablePointer(mutating: inputData))
    if buffers.count == 1 {
      let buffer = buffers[0]
      guard let data = buffer.mData, buffer.mDataByteSize > 0 else { return }
      writeAll(data, Int(buffer.mDataByteSize))
    } else if buffers.count >= 2 {
      let left = buffers[0]
      let right = buffers[1]
      guard let l = left.mData?.assumingMemoryBound(to: Float.self),
        let r = right.mData?.assumingMemoryBound(to: Float.self)
      else { return }
      let frames = Int(left.mDataByteSize) / MemoryLayout<Float>.size
      if scratch.count < frames * 2 { scratch = [Float](repeating: 0, count: frames * 2) }
      for i in 0..<frames {
        scratch[2 * i] = l[i]
        scratch[2 * i + 1] = r[i]
      }
      scratch.withUnsafeBytes { writeAll($0.baseAddress!, frames * 2 * MemoryLayout<Float>.size) }
    }
  }

  func writeAll(_ pointer: UnsafeRawPointer, _ count: Int) {
    var offset = 0
    while offset < count {
      let written = Darwin.write(1, pointer + offset, count - offset)
      if written <= 0 {
        if errno == EINTR { continue }
        exit(0)  // the reader is gone
      }
      offset += written
    }
  }

  /// Re-selects processes when the process list changes and updates the tap if needed.
  func watchProcesses() {
    var addr = address(kAudioHardwarePropertyProcessObjectList)
    AudioObjectAddPropertyListenerBlock(AudioObjectID(kAudioObjectSystemObject), &addr, queue) {
      [weak self] _, _ in self?.refresh()
    }
  }

  func refresh() {
    let match = select(selection)
    guard Set(match.objects) != Set(current) else { return }
    current = match.objects
    var description = description(for: current)
    var addr = address(kAudioTapPropertyDescription)
    let status = withUnsafeMutablePointer(to: &description) { pointer in
      AudioObjectSetPropertyData(
        tapID, &addr, 0, nil, UInt32(MemoryLayout<CATapDescription>.size), pointer)
    }
    log("processes", ["pids": match.pids.map(Int.init), "status": Int(status)])
  }

  func stop() {
    if let procID {
      AudioDeviceStop(aggregateID, procID)
      AudioDeviceDestroyIOProcID(aggregateID, procID)
    }
    if aggregateID != kAudioObjectUnknown { AudioHardwareDestroyAggregateDevice(aggregateID) }
    if tapID != kAudioObjectUnknown { AudioHardwareDestroyProcessTap(tapID) }
  }
}

// MARK: - main

signal(SIGPIPE, SIG_IGN)
let args = Array(CommandLine.arguments.dropFirst())

func value(after flag: String) -> String? {
  guard let index = args.firstIndex(of: flag), index + 1 < args.count else { return nil }
  return args[index + 1]
}

switch args.first {
case "list":
  runList()
case "capture":
  let selection: Selection
  if let window = value(after: "--window"), let id = UInt32(window) {
    guard let pid = windowOwnerPID(id) else { fail("Window not found") }
    log("window", ["pid": Int(pid), "bundleId": bundleID(ofPID: pid)])
    selection = .include(root: pid)
  } else if let pid = value(after: "--pid"), let root = pid_t(pid) {
    selection = .include(root: root)
  } else if let list = value(after: "--exclude") {
    selection = .exclude(bundles: list.split(separator: ",").map(String.init))
  } else {
    fail("Usage: watchpair-audio capture --window <id> | --pid <pid> | --exclude <bundle,...>")
  }
  let capture = Capture(selection)
  capture.start()
  let stopAndExit: () -> Never = {
    capture.stop()
    exit(0)
  }
  for sig in [SIGTERM, SIGINT] {
    signal(sig, SIG_IGN)
    let source = DispatchSource.makeSignalSource(signal: sig, queue: .main)
    source.setEventHandler { stopAndExit() }
    source.resume()
    _ = Unmanaged.passRetained(source)
  }
  // Exit when the parent closes stdin (or dies).
  DispatchQueue.global().async {
    while FileHandle.standardInput.availableData.count > 0 {}
    DispatchQueue.main.async { stopAndExit() }
  }
  dispatchMain()
default:
  fail("Usage: watchpair-audio list | capture ...")
}
