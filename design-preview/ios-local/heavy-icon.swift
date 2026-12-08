// The Heavy app icon, 1024 px: a white dumbbell, lit like glass,
// on a black ground with a soft light from above. Usage: swift heavy-icon.swift out.png [splash N]
// "splash N" draws the dumbbell alone, small, in the middle of a black N x N launch image instead.
import AppKit

let args = CommandLine.arguments
let out = args.count > 1 ? args[1] : "heavy-icon.png"
let splash = args.count > 3 && args[2] == "splash"
let N: CGFloat = splash ? CGFloat(Double(args[3]) ?? 2732) : 1024
let S: CGFloat = 1024
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(N), pixelsHigh: Int(N), bitsPerSample: 8,
  samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.saveGraphicsState()
let ctx = NSGraphicsContext(bitmapImageRep: rep)!
NSGraphicsContext.current = ctx
let g = ctx.cgContext
let rgb = CGColorSpaceCreateDeviceRGB()
func c(_ w: CGFloat, _ a: CGFloat = 1) -> CGColor { CGColor(gray: w, alpha: a) }

// Ground: black, a little lift of light from the top (the launch image is plain black).
g.setFillColor(c(0)); g.fill(CGRect(x: 0, y: 0, width: N, height: N))
if splash {
  // The dumbbell about as big as the old mark: a 1024 drawing scaled into 10 % of the side, centred.
  let k = N * 0.1 / S
  g.translateBy(x: N / 2 - S * k / 2, y: N / 2 - S * k / 2)
  g.scaleBy(x: k, y: k)
}
if !splash {
let ground = CGGradient(colorsSpace: rgb, colors: [c(0.17), c(0.06), c(0)] as CFArray, locations: [0, 0.55, 1])!
g.drawRadialGradient(ground, startCenter: CGPoint(x: S/2, y: S*1.02), startRadius: 0,
  endCenter: CGPoint(x: S/2, y: S*1.02), endRadius: S*0.95, options: [])
}

// The dumbbell: a short grip, a big plate and a smaller one each side, and end caps, all rounded,
// level, so it also reads as the H of Heavy. ANGLE (env, degrees) tilts it.
let angle = CGFloat(Double(ProcessInfo.processInfo.environment["ANGLE"] ?? "") ?? 0) * .pi / 180
let bell = CGMutablePath()
func rr(_ cx: CGFloat, _ w: CGFloat, _ h: CGFloat, _ r: CGFloat) {
  bell.addRoundedRect(in: CGRect(x: S/2 + cx - w/2, y: S/2 - h/2, width: w, height: h), cornerWidth: r, cornerHeight: r)
}
rr(0, 470, 78, 24)                         // grip
for sd in [CGFloat(-1), 1] {
  rr(sd * 190, 104, 420, 40)               // big plate
  rr(sd * 288, 78, 300, 32)                // small plate
  rr(sd * 349, 60, 120, 20)                // end cap
}

let mctx = CGContext(data: nil, width: Int(S), height: Int(S), bitsPerComponent: 8, bytesPerRow: 0,
  space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue)!
mctx.setFillColor(c(0)); mctx.fill(CGRect(x: 0, y: 0, width: S, height: S))
mctx.translateBy(x: S/2, y: S/2); mctx.rotate(by: angle); mctx.translateBy(x: -S/2, y: -S/2)
mctx.setFillColor(c(1)); mctx.addPath(bell); mctx.fillPath()
// Thin gaps between the plates, so each one reads on its own.
mctx.setFillColor(c(0))
for sd in [CGFloat(-1), 1] {
  for x in [CGFloat(242), 327] { mctx.fill(CGRect(x: S/2 + sd * x - 5, y: S/2 - 240, width: 10, height: 480)) }
}
let mask = mctx.makeImage()!
let all = CGRect(x: 0, y: 0, width: S, height: S)

// The dumbbell, white glass, with its shadow.
g.saveGState()
if !splash { g.setShadow(offset: CGSize(width: 0, height: -26), blur: 60, color: c(0, 0.75)) }
g.beginTransparencyLayer(auxiliaryInfo: nil)
g.clip(to: all, mask: mask)
let sheen = CGGradient(colorsSpace: rgb, colors: [c(1), c(0.93), c(0.76)] as CFArray, locations: [0, 0.5, 1])!
g.drawLinearGradient(sheen, start: CGPoint(x: 0, y: 900), end: CGPoint(x: 0, y: 160), options: [])
let hi = CGGradient(colorsSpace: rgb, colors: [c(1, 0.9), c(1, 0)] as CFArray, locations: [0, 1])!
g.drawRadialGradient(hi, startCenter: CGPoint(x: 330, y: 640), startRadius: 0,
  endCenter: CGPoint(x: 330, y: 640), endRadius: 300, options: [])
g.endTransparencyLayer()
g.restoreGState()

NSGraphicsContext.restoreGraphicsState()
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: out))
