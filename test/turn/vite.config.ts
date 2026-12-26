import board from '../board/vite.config'

// npx vite build --config test/turn/vite.config.ts
// npx vite preview --config test/turn/vite.config.ts
export default {
  ...board,
  root: import.meta.dirname,
  preview: { ...board.preview, port: 5932 },
}
