// Recolours the launch splash for the local Mono Glass build: the background becomes pure black,
// the green dumbbell white. Usage: swift mono-splash.swift in.png out.png
import AppKit
let a = CommandLine.arguments
guard a.count == 3, let img = NSImage(contentsOfFile: a[1]),
      let tiff = img.tiffRepresentation, let src = NSBitmapImageRep(data: tiff) else { print("bad input"); exit(1) }
let w = src.pixelsWide, h = src.pixelsHigh
let out = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: w, pixelsHigh: h, bitsPerSample: 8, samplesPerPixel: 4,
  hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
for y in 0..<h { for x in 0..<w {
  let c = src.colorAt(x: x, y: y)!.usingColorSpace(.deviceRGB)!
  // How far the pixel is from the background (#0c0e12) toward the brand green: the green channel.
  let t = max(0, min(1, (c.greenComponent - 0.055) / (0.9 - 0.055)))
  out.setColor(NSColor(deviceRed: t, green: t, blue: t, alpha: 1), atX: x, y: y)
} }
try! out.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[2]))
