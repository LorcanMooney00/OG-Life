// The app with made-up things in it, as in `test/board`, which also says how
// smoothly the reader turned from the shelf to the board and back.
import '../board/main'
import './turn.css'
import { watchTurns } from './watch'

watchTurns(document.querySelector('output')!)
