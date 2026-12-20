# AudioFlow — Audio-Reactive Motion Design Studio

![License](https://img.shields.io/badge/License-GPLv3-blue.svg)
![React](https://img.shields.io/badge/React-19-61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6)
![Three.js](https://img.shields.io/badge/Three.js-WebGL-black)

AudioFlow is an open-source, browser-based motion design studio that transforms audio into cinematic, audio-reactive visual experiences using real-time audio analysis, WebGL rendering, and video export.

Built for musicians, content creators, motion designers, and creative developers.

## Live Demo

[Launch AudioFlow Studio](https://audioflow-inky.vercel.app/)

## Key Features

- **Real-time audio visualization:** Generate visuals that respond dynamically to audio.
- **Cinematic rendering:** Create immersive visual experiences using WebGL shaders.
- **Audio analysis:** Analyze audio signals using the Web Audio API.
- **Visual worlds:** Explore different audio-reactive visual environments.
- **Custom audio:** Import your own audio files.
- **Demo tracks:** Explore the studio using built-in audio samples.
- **Video export:** Create videos from audio-reactive visual compositions.
- **Browser-based editor:** Work directly from your web browser.

## Why AudioFlow?

AudioFlow aims to make creative audio visualization and motion design more accessible without requiring complex desktop software.

The project provides an open foundation for developers to experiment with real-time graphics, audio processing, shaders, and browser-based video generation.

## Technology Stack

| Technology | Purpose |
|---|---|
| React 19 | User interface |
| TypeScript | Type-safe development |
| Three.js | 3D graphics and rendering |
| WebGL | GPU-accelerated visuals |
| Web Audio API | Real-time audio analysis |
| Tailwind CSS | Styling |
| Motion | UI animations |
| Vite | Development and build tooling |
| MP4/WebM Muxer | Video export |

## Getting Started

### Prerequisites

- Node.js
- npm
- A modern browser with WebGL support

### Installation

```bash
git clone https://github.com/nasavideoideas-dot/audioFlow.git
cd audioFlow
npm ci
```

### Start Development Server

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### Production Build

```bash
npm run build
npm run preview
```

### Testing and Type Checking

```bash
npm run test
npm run lint
```

## Project Structure

```text
audioFlow/
├── public/
├── scripts/
├── src/
│   ├── components/
│   ├── editor/
│   ├── site/
│   └── App.tsx
├── test/
├── LICENSE
├── README.md
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Roadmap

- Expand the library of audio-reactive visual worlds.
- Improve rendering and export performance.
- Introduce additional shader effects.
- Improve browser and device compatibility.
- Expand automated test coverage.
- Improve developer documentation.
- Encourage community-created visual effects.

## Contributing

Contributions are welcome from developers, designers, and creative technologists.

You can contribute through bug fixes, performance improvements, new visual effects, documentation, accessibility improvements, and feature suggestions.

1. Fork the repository.
2. Create a feature branch.
3. Implement and test your changes.
4. Submit a pull request describing your contribution.

## Issues and Feature Requests

Report bugs or suggest improvements through [GitHub Issues](https://github.com/nasavideoideas-dot/audioFlow/issues).

## License

AudioFlow is licensed under the GNU General Public License v3.0.

See the [LICENSE](LICENSE) file for the complete license terms.

## Maintainer

Maintained by [nasavideoideas-dot](https://github.com/nasavideoideas-dot).

If you find AudioFlow useful, consider starring the repository and contributing to its development.
