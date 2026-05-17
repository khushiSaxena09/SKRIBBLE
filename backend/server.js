const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const rooms = require("./rooms");
const words = require("./words");

const app = express();

app.use(cors());

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    // origin: "http://localhost:5173",
    origin: "https://your-frontend.vercel.app",
    methods: ["GET", "POST"],
  },
});

function normalizeWord(word) {
  return word.toLowerCase().trim();
}

function generateRoomId() {
  return Math.random().toString(36).substring(2, 8);
}

function getRandomWords(count = 3) {
  const shuffled = [...words].sort(() => 0.5 - Math.random());

  return shuffled.slice(0, count);
}

function startRound(roomId) {
  const room = rooms[roomId];

  if (!room) return;

  // ALL PLAYERS FINISHED TURN
  if (room.currentTurn >= room.players.length) {
    room.currentTurn = 0;

    room.currentRound++;
  }

  // GAME OVER
  if (room.currentRound > room.totalRounds) {
    io.to(roomId).emit("game_over", {
      players: room.players,
    });

    return;
  }

  room.guessedPlayers = [];

  const drawer = room.players[room.currentTurn];

  room.drawerId = drawer.id;

  const wordOptions = getRandomWords(room.settings.wordChoices);

  io.to(drawer.id).emit("choose_word", {
    wordOptions,
  });

  io.to(roomId).emit("game_state", {
    phase: "choosing",
    currentRound: room.currentRound,
    totalRounds: room.totalRounds,
    drawer: drawer.name,
    drawerId: drawer.id,
  });

  console.log("Round Started");
}

io.on("connection", (socket) => {
  console.log("User Connected:", socket.id);

  // CREATE ROOM
  socket.on("create_room", ({ playerName, isPublic, settings }) => {
    const roomId = generateRoomId();

    rooms[roomId] = {
      roomId,

      isPublic,

      host: socket.id,

      settings: {
        maxPlayers: settings?.maxPlayers || 8,

        rounds: settings?.rounds || 3,

        drawTime: settings?.drawTime || 60,

        wordChoices: settings?.wordChoices || 3,

        hints: settings?.hints || 1,

        wordMode: settings?.wordMode || "normal",
      },

      players: [
        {
          id: socket.id,
          name: playerName,
          score: 0,
          ready: false,
        },
      ],

      currentRound: 1,
      totalRounds: settings?.rounds || 3,

      currentTurn: 0,
      drawerId: null,
      currentWord: "",
      gameStarted: false,
    };

    socket.join(roomId);

    socket.emit("room_created", rooms[roomId]);
    io.emit("rooms_updated");
  });

  // GET PUBLIC ROOMS
  socket.on("get_public_rooms", () => {
    const publicRooms = Object.values(rooms)
      .filter((room) => room.isPublic)
      .map((room) => ({
        roomId: room.roomId,
        players: room.players.length,
        host: room.players.find((p) => p.id === room.host)?.name || "Unknown",
      }));

    socket.emit("public_rooms", publicRooms);
  });

  // JOIN ROOM
  socket.on("join_room", ({ roomId, playerName }) => {
    const room = rooms[roomId];

    if (!room) {
      socket.emit("error_message", "Room not found");
      return;
    }

    // MAX PLAYERS CHECK
    if (room.players.length >= room.settings.maxPlayers) {
      return socket.emit("error_message", "Room is full!");
    }

    const player = {
      id: socket.id,

      name: playerName,

      score: 0,

      ready: false,
    };

    room.players.push(player);

    socket.join(roomId);

    io.to(roomId).emit("player_joined", room);
    io.emit("rooms_updated");
  });

  // READY SYSTEM
  socket.on("toggle_ready", ({ roomId }) => {
    const room = rooms[roomId];

    if (!room) return;

    const player = room.players.find((p) => p.id === socket.id);

    if (!player) return;

    player.ready = !player.ready;

    io.to(roomId).emit("player_joined", room);
  });

  // START GAME
  socket.on("start_game", ({ roomId }) => {
    const room = rooms[roomId];

    if (!room) return;

    if (room.host !== socket.id) return;
    // READY CHECK

    room.gameStarted = true;

    io.to(roomId).emit("game_started");

    startRound(roomId);
  });

  // WORD CHOSEN
  socket.on("word_chosen", ({ roomId, word }) => {
    const room = rooms[roomId];

    if (!room) return;

    room.currentWord = word;

    io.to(roomId).emit("game_state", {
      phase: "drawing",

      currentRound: room.currentRound,

      totalRounds: room.totalRounds,

      drawer: room.players.find((p) => p.id === room.drawerId)?.name,

      drawerId: room.drawerId,

      wordLength: room.settings.wordMode === "hidden" ? 0 : word.length,
    });

    // ROUND TIMER
    let timeLeft = room.settings.drawTime;


    // CLEAR OLD TIMER
if (room.timer) {
  clearInterval(room.timer);
}

// CLEAR OLD HINTS
room.hintTimeouts.forEach((timeout) => clearTimeout(timeout));

room.hintTimeouts = [];
room.timer = setInterval(() => {
    // const timer = setInterval(() => {
      io.to(roomId).emit("timer_update", {
        timeLeft,
      });

      timeLeft--;

      if (timeLeft < 0) {
        // clearInterval(timer);
clearInterval(room.timer);
room.timer = null;
        io.to(roomId).emit("round_end", {
          word,
        });

        room.currentTurn++;

        setTimeout(() => {
          startRound(roomId);
        }, 3000);
      }
    }, 1000);

    // HINTS
    const wordLetters = word.split("");

    // function generateHint(revealCount) {
    //   return wordLetters
    //     .map((char, index) => {
    //       if (index < revealCount) {
    //         return char;
    //       }

    //       return "_";
    //     })
    //     .join(" ");
    // }
function generateHint(word, revealCount) {
  const chars = word.split("");

  // random unique indexes
  const revealedIndexes = [];

  while (revealedIndexes.length < revealCount) {
    const randomIndex = Math.floor(Math.random() * chars.length);

    if (
      chars[randomIndex] !== " " &&
      !revealedIndexes.includes(randomIndex)
    ) {
      revealedIndexes.push(randomIndex);
    }
  }

  return chars
    .map((char, index) => {
      if (char === " ") return " ";

      return revealedIndexes.includes(index) ? char : "_";
    })
    .join(" ");
}

    // HINT 1
    if (room.settings.hints >= 1) {
      setTimeout(() => {
        io.to(roomId).emit("hint", {
          // hint: generateHint(1),
          hint: generateHint(word, 1),
        });
      }, 20000);
    }

    // HINT 2
    if (room.settings.hints >= 2) {
      setTimeout(() => {
        io.to(roomId).emit("hint", {
          // hint: generateHint(2),
          hint: generateHint(word, 2),
        });
      }, 40000);
    }

    // HINT 3
    if (room.settings.hints >= 3) {
      setTimeout(() => {
        io.to(roomId).emit("hint", {
          // hint: generateHint(3)
          hint: generateHint(word, 3),
        });
      }, 60000);
    }
  });

  // DISCONNECT
  socket.on("disconnect", () => {
    console.log("Disconnected:", socket.id);

    for (const roomId in rooms) {
      const room = rooms[roomId];

      const leavingPlayer = room.players.find(
        (player) => player.id === socket.id,
      );

      room.players = room.players.filter((player) => player.id !== socket.id);

      io.to(roomId).emit("player_left", {
        playerId: socket.id,
        players: room.players,
      });

      if (room.players.length === 0) {
        delete rooms[roomId];
      } else {
        if (room.host === socket.id) {
          room.host = room.players[0].id;
        }

        io.to(roomId).emit("player_joined", room);
        io.emit("rooms_updated");
      }
    }
  });

  // DRAW START
  socket.on("draw_start", ({ roomId, stroke }) => {
    socket.to(roomId).emit("draw_start", {
      stroke,
    });
  });

  // DRAW MOVE
  socket.on("draw_move", ({ roomId, point }) => {
    socket.to(roomId).emit("draw_move", {
      point,
    });
  });

  // DRAW END
  socket.on("draw_end", ({ roomId }) => {
    socket.to(roomId).emit("draw_end");
  });

  // CLEAR CANVAS
  socket.on("clear_canvas", ({ roomId }) => {
    io.to(roomId).emit("clear_canvas");
  });

  // UNDO
  socket.on("undo_canvas", ({ roomId }) => {
    io.to(roomId).emit("undo_canvas");
  });

  // CHAT / GUESS
  socket.on("send_message", ({ roomId, message }) => {
    const room = rooms[roomId];

    if (!room) return;

    const player = room.players.find((p) => p.id === socket.id);

    if (!player) return;

    // DRAWER CANNOT GUESS
    if (room.drawerId === socket.id) {
      return;
    }

    const normalizedMessage = normalizeWord(message);

    const normalizedWord = normalizeWord(room.currentWord);

    // CORRECT GUESS
    if (normalizedMessage === normalizedWord) {
      // already guessed
      if (room.guessedPlayers.includes(socket.id)) {
        return;
      }

      room.guessedPlayers.push(socket.id);

      // SCORE
      player.score += 10;

      io.to(roomId).emit("correct_guess", {
        playerName: player.name,
        score: player.score,
        players: room.players,
      });

      // ALL GUESSED
      const totalGuessers = room.players.length - 1;

      if (room.guessedPlayers.length >= totalGuessers) {
        io.to(roomId).emit("round_end", {
          word: room.currentWord,
        });

        room.currentTurn++;

        setTimeout(() => {
          startRound(roomId);
        }, 3000);
      }
    } else {
      // NORMAL CHAT
      io.to(roomId).emit("chat_message", {
        playerName: player.name,
        message,
      });
    }
  });
});

server.listen(3000, () => {
  console.log("Server running on port 3000");
});
