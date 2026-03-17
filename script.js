const PIECES = {
    'wk': 'https://upload.wikimedia.org/wikipedia/commons/4/42/Chess_klt45.svg',
    'wq': 'https://upload.wikimedia.org/wikipedia/commons/1/15/Chess_qlt45.svg',
    'wr': 'https://upload.wikimedia.org/wikipedia/commons/7/72/Chess_rlt45.svg',
    'wb': 'https://upload.wikimedia.org/wikipedia/commons/b/b1/Chess_blt45.svg',
    'wn': 'https://upload.wikimedia.org/wikipedia/commons/7/70/Chess_nlt45.svg',
    'wp': 'https://upload.wikimedia.org/wikipedia/commons/4/45/Chess_plt45.svg',
    'bk': 'https://upload.wikimedia.org/wikipedia/commons/f/f0/Chess_kdt45.svg',
    'bq': 'https://upload.wikimedia.org/wikipedia/commons/4/47/Chess_qdt45.svg',
    'br': 'https://upload.wikimedia.org/wikipedia/commons/f/ff/Chess_rdt45.svg',
    'bb': 'https://upload.wikimedia.org/wikipedia/commons/9/98/Chess_bdt45.svg',
    'bn': 'https://upload.wikimedia.org/wikipedia/commons/e/ed/Chess_ndt45.svg',
    'bp': 'https://upload.wikimedia.org/wikipedia/commons/c/c7/Chess_pdt45.svg',
};

// Initial board setup. R=0 is top (Black side), R=7 is bottom (White side)
const INITIAL_BOARD = [
    ['br', 'bn', 'bb', 'bq', 'bk', 'bb', 'bn', 'br'],
    ['bp', 'bp', 'bp', 'bp', 'bp', 'bp', 'bp', 'bp'],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    [null, null, null, null, null, null, null, null],
    ['wp', 'wp', 'wp', 'wp', 'wp', 'wp', 'wp', 'wp'],
    ['wr', 'wn', 'wb', 'wq', 'wk', 'wb', 'wn', 'wr']
];

let board = [];
let currentTurn = 'w';
let selectedSquare = null;
let validMoves = [];

let castlingRights = {
    'wk': true, // White King has not moved
    'wq_rook': true, // a1 rook
    'wk_rook': true, // h1 rook
    'bk': true,
    'bq_rook': true, // a8 rook
    'bk_rook': true  // h8 rook
};

const boardElement = document.getElementById('chessboard');
const statusElement = document.getElementById('status');
const resetBtn = document.getElementById('reset-btn');

function initGame() {
    // Deep copy INITIAL_BOARD
    board = INITIAL_BOARD.map(row => [...row]);
    currentTurn = 'w';
    selectedSquare = null;
    validMoves = [];
    castlingRights = {
        'wk': true, 'wq_rook': true, 'wk_rook': true,
        'bk': true, 'bq_rook': true, 'bk_rook': true
    };
    updateStatus();
    renderBoard();
}

function renderBoard() {
    boardElement.innerHTML = '';
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const square = document.createElement('div');
            // Checkered pattern
            square.className = `square ${(r + c) % 2 === 0 ? 'light' : 'dark'}`;
            square.dataset.row = r;
            square.dataset.col = c;
            
            // Highlight selected square
            if (selectedSquare && selectedSquare.r === r && selectedSquare.c === c) {
                square.classList.add('selected');
            }

            // Highlight valid moves
            const move = validMoves.find(m => m.r === r && m.c === c);
            if (move) {
                if (board[r][c] !== null) {
                    square.classList.add('highlight-capture');
                } else {
                    square.classList.add('highlight');
                }
            }

            // Add piece image if exists
            const pieceCode = board[r][c];
            if (pieceCode) {
                const img = document.createElement('img');
                img.src = PIECES[pieceCode];
                img.className = 'piece';
                img.draggable = false;
                square.appendChild(img);
            }

            square.addEventListener('click', () => handleSquareClick(r, c));
            boardElement.appendChild(square);
        }
    }
}

function handleSquareClick(r, c) {
    if (statusElement.classList.contains('checkmate')) return; // Game over

    const piece = board[r][c];
    
    // If a square is already selected
    if (selectedSquare) {
        // If clicked on a valid move, execute the move
        const moveIndex = validMoves.findIndex(m => m.r === r && m.c === c);
        if (moveIndex !== -1) {
            executeMove(selectedSquare.r, selectedSquare.c, r, c);
            selectedSquare = null;
            validMoves = [];
            renderBoard();
            return;
        }
        
        // If clicked on another piece of same color, change selection
        if (piece && piece[0] === currentTurn) {
            selectedSquare = { r, c };
            validMoves = getLegalMoves(r, c);
            renderBoard();
            return;
        }

        // Clicked elsewhere, deselection
        selectedSquare = null;
        validMoves = [];
        renderBoard();
        return;
    }

    // No square selected yet, click own piece
    if (piece && piece[0] === currentTurn) {
        selectedSquare = { r, c };
        validMoves = getLegalMoves(r, c);
        renderBoard();
    }
}

// Get pseudo-legal moves for a piece (without check validation)
function getPseudoLegalMoves(targetColor, r, c, boardState) {
    const piece = boardState[r][c];
    if (!piece || piece[0] !== targetColor) return [];
    
    const type = piece[1];
    let moves = [];
    
    // Helper to add move, returns true if should continue sliding
    const addMove = (nr, nc) => {
        if (nr < 0 || nr > 7 || nc < 0 || nc > 7) return false;
        const targetPiece = boardState[nr][nc];
        if (!targetPiece) {
            moves.push({r: nr, c: nc});
            return true;
        }
        // Capture
        if (targetPiece[0] !== targetColor) {
            moves.push({r: nr, c: nc});
        }
        return false;
    };

    if (type === 'p') {
        const dir = targetColor === 'w' ? -1 : 1;
        const startRow = targetColor === 'w' ? 6 : 1;
        
        // Push 1
        if (boardState[r + dir] && boardState[r + dir][c] === null) {
            moves.push({r: r + dir, c: c});
            // Push 2
            if (r === startRow && boardState[r + 2 * dir] && boardState[r + 2 * dir][c] === null) {
                moves.push({r: r + 2 * dir, c: c});
            }
        }
        // Captures
        if (boardState[r + dir] && c - 1 >= 0 && boardState[r + dir][c - 1] && boardState[r + dir][c - 1][0] !== targetColor) {
            moves.push({r: r + dir, c: c - 1});
        }
        if (boardState[r + dir] && c + 1 <= 7 && boardState[r + dir][c + 1] && boardState[r + dir][c + 1][0] !== targetColor) {
            moves.push({r: r + dir, c: c + 1});
        }
    } 
    else if (type === 'n') {
        const knightJumps = [
            [-2, -1], [-2, 1], [-1, -2], [-1, 2],
            [1, -2], [1, 2], [2, -1], [2, 1]
        ];
        knightJumps.forEach(([dr, dc]) => addMove(r + dr, c + dc));
    }
    else if (type === 'k') {
        const dirs = [
            [-1, -1], [-1, 0], [-1, 1],
            [0, -1],           [0, 1],
            [1, -1],  [1, 0],  [1, 1]
        ];
        dirs.forEach(([dr, dc]) => addMove(r + dr, c + dc));
        
        // Castling logic (only check castling rights and path clear, check full validation later)
        // White Castling
        if (targetColor === 'w' && castlingRights['wk']) {
            // King side
            if (castlingRights['wk_rook'] && !boardState[7][5] && !boardState[7][6]) {
                moves.push({r: 7, c: 6, castling: 'kingside'});
            }
            // Queen side
            if (castlingRights['wq_rook'] && !boardState[7][1] && !boardState[7][2] && !boardState[7][3]) {
                moves.push({r: 7, c: 2, castling: 'queenside'});
            }
        }
        // Black Castling
        if (targetColor === 'b' && castlingRights['bk']) {
            // King side
            if (castlingRights['bk_rook'] && !boardState[0][5] && !boardState[0][6]) {
                moves.push({r: 0, c: 6, castling: 'kingside'});
            }
            // Queen side
            if (castlingRights['bq_rook'] && !boardState[0][1] && !boardState[0][2] && !boardState[0][3]) {
                moves.push({r: 0, c: 2, castling: 'queenside'});
            }
        }
    }
    else {
        // Sliding pieces
        const dirs = [];
        if (type === 'r' || type === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]); // Straight
        if (type === 'b' || type === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]); // Diagonal
        
        dirs.forEach(([dr, dc]) => {
            let nr = r + dr;
            let nc = c + dc;
            while (addMove(nr, nc)) {
                nr += dr;
                nc += dc;
            }
        });
    }
    
    return moves;
}

function getLegalMoves(r, c) {
    const pieceColor = board[r][c][0];
    const pseudoMoves = getPseudoLegalMoves(pieceColor, r, c, board);
    
    return pseudoMoves.filter(move => {
        // Handle castling validation specially
        if (move.castling) {
            // Cannot castle out of, through, or into check
            if (isCheck(pieceColor, board)) return false;
            
            const rKing = pieceColor === 'w' ? 7 : 0;
            // King side
            if (move.castling === 'kingside') {
                if (isSquareAttacked(rKing, 5, pieceColor === 'w' ? 'b' : 'w', board)) return false;
                if (isSquareAttacked(rKing, 6, pieceColor === 'w' ? 'b' : 'w', board)) return false;
            }
            // Queen side
            if (move.castling === 'queenside') {
                if (isSquareAttacked(rKing, 3, pieceColor === 'w' ? 'b' : 'w', board)) return false;
                if (isSquareAttacked(rKing, 2, pieceColor === 'w' ? 'b' : 'w', board)) return false;
            }
            return true;
        }

        // Standard move simulation to check if King is left in check
        // Deep copy board
        const tempBoard = board.map(row => [...row]);
        tempBoard[move.r][move.c] = tempBoard[r][c];
        tempBoard[r][c] = null;
        
        return !isCheck(pieceColor, tempBoard);
    });
}

function isSquareAttacked(r, c, attackerColor, boardState) {
    for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 8; j++) {
            const piece = boardState[i][j];
            if (piece && piece[0] === attackerColor) {
                // To prevent infinite loop with king checks, temporarily disable castling moves
                const moves = getPseudoLegalMoves(attackerColor, i, j, boardState);
                if (moves.some(m => m.r === r && m.c === c)) {
                    return true;
                }
            }
        }
    }
    return false;
}

function getKingPos(color, boardState) {
    const kingCode = color + 'k';
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (boardState[r][c] === kingCode) return {r, c};
        }
    }
    return null; // Should not happen in standard play
}

function isCheck(color, boardState) {
    const kPos = getKingPos(color, boardState);
    if (!kPos) return false;
    const attackerColor = color === 'w' ? 'b' : 'w';
    return isSquareAttacked(kPos.r, kPos.c, attackerColor, boardState);
}

function isCheckmate(color) {
    if (!isCheck(color, board)) return false;
    
    // Check if any legal move can escape check
    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            if (board[r][c] && board[r][c][0] === color) {
                const moves = getLegalMoves(r, c);
                if (moves.length > 0) return false;
            }
        }
    }
    return true;
}

function updateStatus() {
    statusElement.className = 'status'; // reset classes
    if (isCheckmate(currentTurn)) {
        statusElement.textContent = `Checkmate! ${currentTurn === 'w' ? 'Black' : 'White'} Wins!`;
        statusElement.classList.add('checkmate');
    } else if (isCheck(currentTurn, board)) {
        statusElement.textContent = `${currentTurn === 'w' ? 'White' : 'Black'} is in CHECK!`;
        statusElement.classList.add('check');
    } else {
        statusElement.textContent = `${currentTurn === 'w' ? 'White' : 'Black'}'s Turn`;
        statusElement.classList.add(currentTurn === 'w' ? 'white-turn' : 'black-turn');
    }
}

function executeMove(fromR, fromC, toR, toC) {
    const piece = board[fromR][fromC];
    const targetPiece = board[toR][toC];
    let isCastling = false;

    // Check if it's a Castling move being executed
    if (piece[1] === 'k' && Math.abs(fromC - toC) === 2) {
        isCastling = true;
        if (toC === 6) { // Kingside
            board[fromR][5] = board[fromR][7]; // Move Rook
            board[fromR][7] = null;
        } else if (toC === 2) { // Queenside
            board[fromR][3] = board[fromR][0]; // Move Rook
            board[fromR][0] = null;
        }
    }

    // Move piece
    board[toR][toC] = piece;
    board[fromR][fromC] = null;

    // Pawn Promotion (Auto-promote to Queen)
    if (piece[1] === 'p') {
        if (toR === 0 && piece[0] === 'w') {
            board[toR][toC] = 'wq';
        } else if (toR === 7 && piece[0] === 'b') {
            board[toR][toC] = 'bq';
        }
    }

    // Update castling rights
    if (piece === 'wk') castlingRights['wk'] = false;
    if (piece === 'bk') castlingRights['bk'] = false;
    
    // If a rook moves or is captured, remove its castling right
    if (piece === 'wr' && fromR === 7 && fromC === 0) castlingRights['wq_rook'] = false;
    if (piece === 'wr' && fromR === 7 && fromC === 7) castlingRights['wk_rook'] = false;
    if (piece === 'br' && fromR === 0 && fromC === 0) castlingRights['bq_rook'] = false;
    if (piece === 'br' && fromR === 0 && fromC === 7) castlingRights['bk_rook'] = false;
    
    if (targetPiece === 'wr' && toR === 7 && toC === 0) castlingRights['wq_rook'] = false;
    if (targetPiece === 'wr' && toR === 7 && toC === 7) castlingRights['wk_rook'] = false;
    if (targetPiece === 'br' && toR === 0 && toC === 0) castlingRights['bq_rook'] = false;
    if (targetPiece === 'br' && toR === 0 && toC === 7) castlingRights['bk_rook'] = false;

    // Switch turns
    currentTurn = currentTurn === 'w' ? 'b' : 'w';

    updateStatus();
}

resetBtn.addEventListener('click', initGame);

// Start game on load
initGame();
