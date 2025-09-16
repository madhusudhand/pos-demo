# Food Truck POS System: Technical Architecture and Demo Application

> Author: Madhu Dollu

For this architecture I would be assuming a food truck chain (multiple food trucks operating in different locations)
and each of them having 4 tablets (2 kiosks, 1 kitchen, 1 dispatch).
They should work offline and performant on older Android hardware.

## Part 1:

Architecture & System Design

Detailed design document is available here [POS-Architecture](./POS-Architecture.md)

## Part 2:

Technical Implementation

A sample demo application has been implemented to demonstrate the concept.

For the implementation I would like to consider the following stack keeping a balance between best developer experience and device limitations.

- React
- TailwindCSS for UI
- Dexie for IndexedDB
- SVG assets when possible, otherwise compressed PNGs
- WebRTC for P2P communication (Not part of this demo)
- WebSocket connection for cloud. (Not part of this demo)

### Setup instructions

1. pnpm install
2. pnpm start

### Build information

Without assets (which are screenshots), the app is about 133 kb.

> pnpm build

```
vite v7.1.5 building for production...
✓ 432 modules transformed.
dist/index.html                   0.46 kB │ gzip:   0.30 kB
dist/assets/index-CUTiXLeD.css   19.13 kB │ gzip:   4.86 kB
dist/assets/index-CgkXeqR0.js   423.29 kB │ gzip: 133.58 kB
✓ built in 1.20s
```

It should launch the app: http://localhost:5173/

### Screenshots

<img src="./src/assets/screenshots/orders.png" />

<img src="./src/assets/screenshots/customization.png" />

<img src="./src/assets/screenshots/cart.png" />

<img src="./src/assets/screenshots/payment.png" />
