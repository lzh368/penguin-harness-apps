import Cocoa
import CoreGraphics
import Foundation

// Unbuffered stdout so Electron / Workbench receives JSON lines immediately
setbuf(stdout, nil)

struct TargetGeometry: Codable {
    var mode: String        // "display" | "window" | "area"
    var displayId: UInt32?
    var windowId: UInt32?
    var windowName: String?
    var x: Double
    var y: Double
    var width: Double
    var height: Double
    var scaleFactor: Double
}

struct ReadyPayload: Codable {
    let type: String        // "ready"
    let epochMs: Double     // Date().timeIntervalSince1970 * 1000
    let target: TargetGeometry
}

struct MouseEventPayload: Codable {
    let t: Double           // elapsed ms since tracker start
    let epochMs: Double     // wall-clock ms (Date().timeIntervalSince1970 * 1000) for exact alignment with MediaRecorder
    let x: Double           // normalized 0.0 ... 1.0 inside target bounds
    let y: Double           // normalized 0.0 ... 1.0 inside target bounds (top-left origin)
    let rawX: Double        // global CGEvent X (top-left of main display)
    let rawY: Double        // global CGEvent Y (top-left of main display)
    let relX: Double        // X relative to target origin at the moment of the event
    let relY: Double        // Y relative to target origin at the moment of the event
    let targetX: Double     // dynamic target origin X at the moment of the event
    let targetY: Double     // dynamic target origin Y at the moment of the event
    let screenW: Double     // dynamic target width in points at the moment of the event
    let screenH: Double     // dynamic target height in points at the moment of the event
    let scaleFactor: Double // backingScaleFactor (Retina 2.0 or 1.0)
    let inBounds: Bool      // true if cursor is inside target bounds
    let type: String        // "move" | "down" | "up"
    let button: Int         // 0 = left, 1 = right
}

struct DisplayMetadata: Codable {
    let displayId: UInt32
    let isMain: Bool
    let x: Double
    let y: Double
    let width: Double
    let height: Double
    let scaleFactor: Double
}

struct WindowMetadata: Codable {
    let windowId: UInt32
    let ownerName: String
    let title: String
    let x: Double
    let y: Double
    let width: Double
    let height: Double
    let displayId: UInt32
    let scaleFactor: Double
}

struct MetadataListPayload: Codable {
    let displays: [DisplayMetadata]
    let windows: [WindowMetadata]
}

func getScaleFactorForDisplay(_ displayId: CGDirectDisplayID) -> Double {
    for screen in NSScreen.screens {
        if let num = screen.deviceDescription[NSDeviceDescriptionKey("NSScreenNumber")] as? NSNumber,
           num.uint32Value == displayId {
            return Double(screen.backingScaleFactor)
        }
    }
    if let mode = CGDisplayCopyDisplayMode(displayId) {
        let logicalW = max(1, mode.width)
        let pixelW = mode.pixelWidth
        return Double(pixelW) / Double(logicalW)
    }
    return Double(NSScreen.main?.backingScaleFactor ?? 2.0)
}

func getActiveDisplays() -> [DisplayMetadata] {
    var count: UInt32 = 0
    CGGetActiveDisplayList(0, nil, &count)
    guard count > 0 else { return [] }
    var ids = [CGDirectDisplayID](repeating: 0, count: Int(count))
    CGGetActiveDisplayList(count, &ids, &count)
    let mainId = CGMainDisplayID()
    return ids.map { id in
        let b = CGDisplayBounds(id)
        return DisplayMetadata(
            displayId: id,
            isMain: id == mainId,
            x: Double(b.origin.x),
            y: Double(b.origin.y),
            width: Double(b.size.width),
            height: Double(b.size.height),
            scaleFactor: getScaleFactorForDisplay(id)
        )
    }
}

func getOnScreenWindows(displays: [DisplayMetadata]) -> [WindowMetadata] {
    let mainId = CGMainDisplayID()
    guard let infoList = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else {
        return []
    }
    var result: [WindowMetadata] = []
    for entry in infoList {
        let layer = entry[kCGWindowLayer as String] as? Int ?? 0
        if layer != 0 { continue }
        guard let winId = entry[kCGWindowNumber as String] as? UInt32,
              let boundsDict = entry[kCGWindowBounds as String] as? [String: CGFloat] else {
            continue
        }
        let wx = Double(boundsDict["X"] ?? 0)
        let wy = Double(boundsDict["Y"] ?? 0)
        let ww = Double(boundsDict["Width"] ?? 0)
        let wh = Double(boundsDict["Height"] ?? 0)
        if ww < 80 || wh < 60 { continue }

        let owner = entry[kCGWindowOwnerName as String] as? String ?? ""
        let title = entry[kCGWindowName as String] as? String ?? ""
        let center = CGPoint(x: wx + ww / 2.0, y: wy + wh / 2.0)

        let matchedDisplay = displays.first(where: { d in
            let rect = CGRect(x: d.x, y: d.y, width: d.width, height: d.height)
            return rect.contains(center)
        })
        let dispId = matchedDisplay?.displayId ?? mainId
        let scale = matchedDisplay?.scaleFactor ?? getScaleFactorForDisplay(mainId)

        result.append(WindowMetadata(
            windowId: winId,
            ownerName: owner,
            title: title,
            x: wx,
            y: wy,
            width: ww,
            height: wh,
            displayId: dispId,
            scaleFactor: scale
        ))
    }
    return result
}

func lookupWindowBounds(windowId: UInt32?, windowName: String?) -> CGRect? {
    guard let infoList = CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]] else {
        return nil
    }
    for entry in infoList {
        let num = entry[kCGWindowNumber as String] as? UInt32
        let title = entry[kCGWindowName as String] as? String ?? ""
        let owner = entry[kCGWindowOwnerName as String] as? String ?? ""
        let matchedById = (windowId != nil && num == windowId)
        let matchedByName = (windowId == nil && windowName != nil && !windowName!.isEmpty && (title == windowName || owner == windowName || title.contains(windowName!)))

        if matchedById || matchedByName {
            if let b = entry[kCGWindowBounds as String] as? [String: CGFloat] {
                let x = b["X"] ?? 0
                let y = b["Y"] ?? 0
                let w = b["Width"] ?? 0
                let h = b["Height"] ?? 0
                if w > 10 && h > 10 {
                    return CGRect(x: x, y: y, width: w, height: h)
                }
            }
        }
    }
    return nil
}

// Parse CLI arguments
let args = CommandLine.arguments
let encoder = JSONEncoder()

if args.contains("--list-metadata") {
    let displays = getActiveDisplays()
    let windows = getOnScreenWindows(displays: displays)
    let payload = MetadataListPayload(displays: displays, windows: windows)
    if let data = try? encoder.encode(payload),
       let str = String(data: data, encoding: .utf8) {
        print(str)
    }
    exit(0)
}

func argValue(_ flag: String) -> String? {
    if let idx = args.firstIndex(of: flag), idx + 1 < args.count {
        return args[idx + 1]
    }
    return nil
}

let mainId = CGMainDisplayID()
let mainBounds = CGDisplayBounds(mainId)

var target = TargetGeometry(
    mode: "display",
    displayId: mainId,
    windowId: nil,
    windowName: nil,
    x: Double(mainBounds.origin.x),
    y: Double(mainBounds.origin.y),
    width: max(1.0, Double(mainBounds.size.width)),
    height: max(1.0, Double(mainBounds.size.height)),
    scaleFactor: getScaleFactorForDisplay(mainId)
)

if let dispStr = argValue("--display-id"), let dispId = UInt32(dispStr) {
    let b = CGDisplayBounds(dispId)
    if b.width > 10 && b.height > 10 {
        target.mode = "display"
        target.displayId = dispId
        target.x = Double(b.origin.x)
        target.y = Double(b.origin.y)
        target.width = Double(b.size.width)
        target.height = Double(b.size.height)
        target.scaleFactor = getScaleFactorForDisplay(dispId)
    }
}

if let winIdStr = argValue("--window-id"), let winId = UInt32(winIdStr) {
    target.mode = "window"
    target.windowId = winId
    if let wb = lookupWindowBounds(windowId: winId, windowName: nil) {
        target.x = Double(wb.origin.x)
        target.y = Double(wb.origin.y)
        target.width = Double(wb.size.width)
        target.height = Double(wb.size.height)
    }
} else if let winName = argValue("--window-name"), !winName.isEmpty {
    target.mode = "window"
    target.windowName = winName
    if let wb = lookupWindowBounds(windowId: nil, windowName: winName) {
        target.x = Double(wb.origin.x)
        target.y = Double(wb.origin.y)
        target.width = Double(wb.size.width)
        target.height = Double(wb.size.height)
    }
}

if let bxStr = argValue("--bounds-x"), let byStr = argValue("--bounds-y"),
   let bwStr = argValue("--bounds-w"), let bhStr = argValue("--bounds-h"),
   let bx = Double(bxStr), let by = Double(byStr),
   let bw = Double(bwStr), let bh = Double(bhStr),
   bw > 10, bh > 10 {
    // Only apply fixed static bounds when NOT tracking a live movable window!
    if target.mode != "window" {
        target.mode = "area"
        target.x = bx
        target.y = by
        target.width = bw
        target.height = bh
    } else if target.width <= 1 || target.height <= 1 {
        // Fallback initial bounds for window if lookupWindowBounds didn't find it yet
        target.x = bx
        target.y = by
        target.width = bw
        target.height = bh
    }
}

let includeOutOfBounds = args.contains("--include-out-of-bounds")
let startEpochMs = Date().timeIntervalSince1970 * 1000.0

// Emit ready handshake immediately so caller knows process is alive and can calibrate clock offset
let ready = ReadyPayload(type: "ready", epochMs: round(startEpochMs * 10) / 10, target: target)
if let data = try? encoder.encode(ready),
   let jsonStr = String(data: data, encoding: .utf8) {
    print(jsonStr)
}

var lastLeftDown = false
var lastRightDown = false
var lastX: Double = -1_000_000
var lastY: Double = -1_000_000
var tickCount: Int = 0

func refreshWindowBoundsIfNeeded(forceImmediate: Bool = false) {
    guard target.mode == "window" else { return }
    // Refresh live window position immediately on every click, and every ~80ms (5 ticks) during movement
    if forceImmediate || tickCount % 5 == 0 {
        if let wb = lookupWindowBounds(windowId: target.windowId, windowName: target.windowName) {
            target.x = Double(wb.origin.x)
            target.y = Double(wb.origin.y)
            target.width = max(1.0, Double(wb.size.width))
            target.height = max(1.0, Double(wb.size.height))
        }
    }
}

func emitEvent(type: String, button: Int = 0) {
    refreshWindowBoundsIfNeeded(forceImmediate: type != "move")

    let cgLoc = CGEvent(source: nil)?.location ?? CGPoint.zero
    let rawX = Double(cgLoc.x)
    let rawY = Double(cgLoc.y)

    let relX = rawX - target.x
    let relY = rawY - target.y
    let w = max(1.0, target.width)
    let h = max(1.0, target.height)

    let rawNormX = relX / w
    let rawNormY = relY / h
    let inside = rawNormX >= 0.0 && rawNormX <= 1.0 && rawNormY >= 0.0 && rawNormY <= 1.0

    // Do NOT clamp out-of-bounds clicks/moves to the edge! Filter them out unless explicitly requested.
    if !inside && !includeOutOfBounds {
        return
    }

    let normX = max(0.0, min(1.0, rawNormX))
    let normY = max(0.0, min(1.0, rawNormY))
    let nowEpochMs = Date().timeIntervalSince1970 * 1000.0
    let elapsedMs = max(0.0, nowEpochMs - startEpochMs)

    let payload = MouseEventPayload(
        t: round(elapsedMs * 10) / 10,
        epochMs: round(nowEpochMs * 10) / 10,
        x: round(normX * 10000) / 10000,
        y: round(normY * 10000) / 10000,
        rawX: round(rawX * 10) / 10,
        rawY: round(rawY * 10) / 10,
        relX: round(relX * 10) / 10,
        relY: round(relY * 10) / 10,
        targetX: round(target.x * 10) / 10,
        targetY: round(target.y * 10) / 10,
        screenW: w,
        screenH: h,
        scaleFactor: target.scaleFactor,
        inBounds: inside,
        type: type,
        button: button
    )

    if let data = try? encoder.encode(payload),
       let jsonStr = String(data: data, encoding: .utf8) {
        print(jsonStr)
    }
}

// Handle SIGTERM / SIGINT cleanly so buffered stdout flushes before exit
signal(SIGTERM, SIG_IGN)
let sigtermSource = DispatchSource.makeSignalSource(signal: SIGTERM, queue: .main)
sigtermSource.setEventHandler {
    fflush(stdout)
    exit(0)
}
sigtermSource.resume()

let timer = DispatchSource.makeTimerSource(queue: DispatchQueue.global(qos: .userInteractive))
timer.schedule(deadline: .now(), repeating: .milliseconds(16))
timer.setEventHandler {
    let leftDown = CGEventSource.buttonState(.combinedSessionState, button: .left)
    let rightDown = CGEventSource.buttonState(.combinedSessionState, button: .right)

    if leftDown && !lastLeftDown {
        emitEvent(type: "down", button: 0)
    } else if !leftDown && lastLeftDown {
        emitEvent(type: "up", button: 0)
    } else if rightDown && !lastRightDown {
        emitEvent(type: "down", button: 1)
    } else if !rightDown && lastRightDown {
        emitEvent(type: "up", button: 1)
    } else {
        let loc = CGEvent(source: nil)?.location ?? .zero
        if abs(Double(loc.x) - lastX) > 0.5 || abs(Double(loc.y) - lastY) > 1.0 || tickCount % 2 == 0 {
            emitEvent(type: "move", button: 0)
            lastX = Double(loc.x)
            lastY = Double(loc.y)
        }
    }

    lastLeftDown = leftDown
    lastRightDown = rightDown
    tickCount += 1
}
timer.resume()

dispatchMain()
