import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { socket } from "../socket";
import GameCanvas from "../components/GameCanvas";
import ChatBox from "../components/ChatBox";

function Game() {
  const location = useLocation();
  const room = location.state;
  const [gameState, setGameState] = useState(null);
  const [wordOptions, setWordOptions] = useState([]);
  const [players, setPlayers] = useState(room.players);
  const [timeLeft, setTimeLeft] = useState(60);
  const [hint, setHint] = useState("");

  useEffect(() => {
    socket.on("choose_word", ({ wordOptions }) => {
      setWordOptions(wordOptions);
    });

    socket.on("game_state", (state) => {
      setGameState(state);
    });

    socket.on("correct_guess", ({ players }) => {
      setPlayers(players);
    });

    socket.on("round_end", ({ word }) => {
      alert(`Round Over! Word was: ${word}`);
    });

    socket.on("timer_update", ({ timeLeft }) => {
      setTimeLeft(timeLeft);
    });

    socket.on("hint", ({ hint }) => {
      setHint(hint);
    });

    socket.on("game_over", ({ players }) => {
      const winner = [...players].sort((a, b) => b.score - a.score)[0];
      alert(`🏆 Winner: ${winner.name}`);
    });

    return () => {
      socket.off("choose_word");
      socket.off("game_state");
      socket.off("correct_guess");
      socket.off("round_end");
      socket.off("game_over");
      socket.off("timer_update");
      socket.off("hint");
    };
  }, []);

  const chooseWord = (word) => {
    socket.emit("word_chosen", {
      roomId: room.roomId,
      word,
    });
    setWordOptions([]);
  };

  return (
    <div className="min-h-screen bg-[#0f172a] text-white">
      {/* BACKGROUND EFFECTS */}
      <div className="absolute top-[-120px] left-[-120px] w-[300px] h-[300px] bg-pink-500 rounded-full blur-[140px] opacity-30"></div>

      <div className="absolute bottom-[-120px] right-[-120px] w-[300px] h-[300px] bg-cyan-500 rounded-full blur-[140px] opacity-30"></div>

      <div className="relative z-10 flex flex-col lg:flex-row gap-6 p-6">
        {/* LEFT SIDE */}
        <div className="flex-1">
          {/* TOP HEADER */}
          <div className="bg-white/10 backdrop-blur-2xl border border-white/10 rounded-[30px] p-6 shadow-2xl mb-6">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
              {/* GAME INFO */}
              <div>
                <h1 className="text-5xl font-black bg-gradient-to-r from-pink-400 to-cyan-400 bg-clip-text text-transparent">
                  🎨 Skribbl Game
                </h1>
                <p className="text-gray-300 mt-2">Multiplayer Drawing Battle</p>
              </div>

              {/* STATUS CARDS */}
              <div className="flex flex-wrap gap-4">
                <div className="bg-white/10 border border-white/10 rounded-2xl px-5 py-4 min-w-[130px]">
                  <p className="text-gray-400 text-sm">Round</p>
                  <h2 className="text-2xl font-bold">
                    {gameState?.currentRound || 1}/{gameState?.totalRounds || 3}
                  </h2>
                </div>

                <div className="bg-white/10 border border-white/10 rounded-2xl px-5 py-4 min-w-[130px]">
                  <p className="text-gray-400 text-sm">Timer</p>
                  <h2 className="text-2xl font-bold text-yellow-300">
                    ⏳ {timeLeft}s
                  </h2>
                </div>

                <div className="bg-white/10 border border-white/10 rounded-2xl px-5 py-4 min-w-[160px]">
                  <p className="text-gray-400 text-sm">Drawer</p>
                  <h2 className="text-xl font-bold text-pink-300">
                    ✏️ {gameState?.drawer || "..."}
                  </h2>
                </div>
              </div>
            </div>
          </div>

          {/* WORD OPTIONS */}
          {wordOptions.length > 0 && (
            <div className="bg-white/10 backdrop-blur-xl border border-white/10 rounded-[30px] p-6 shadow-2xl mb-6">
              <h2 className="text-3xl font-bold mb-6 text-center">
                🎯 Choose Your Word
              </h2>

              <div className="grid md:grid-cols-3 gap-5">
                {wordOptions.map((word) => (
                  <button
                    key={word}
                    onClick={() => chooseWord(word)}
                    className="bg-gradient-to-r from-pink-500 to-purple-600 hover:scale-105 hover:shadow-pink-500/40 transition duration-300 py-5 rounded-3xl text-2xl font-bold shadow-xl"
                  >
                    {word}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* HINT */}
          {hint && (
            <div className="bg-yellow-400/10 border border-yellow-400/20 rounded-3xl p-5 mb-6 shadow-lg">
              <h2 className="text-2xl font-bold text-yellow-300 text-center">
                💡 Hint: {hint}
              </h2>
            </div>
          )}

          {/* WORD LENGTH */}
          {gameState?.wordLength && (
            <div className="bg-cyan-500/10 border border-cyan-400/20 rounded-3xl p-5 mb-6 shadow-lg text-center">
              <h2 className="text-3xl tracking-[12px] font-black text-cyan-300">
                {"_ ".repeat(gameState.wordLength)}
              </h2>
            </div>
          )}

          {/* CANVAS CARD */}
          <div className="bg-white/10 backdrop-blur-2xl border border-white/10 rounded-[35px] p-6 shadow-[0_20px_80px_rgba(0,0,0,0.4)]">
            <GameCanvas
              roomId={room.roomId}
              // isDrawer={room.host === socket.id}
              isDrawer={gameState?.drawerId === socket.id}
            />
          </div>
        </div>

        {/* RIGHT SIDE CHAT */}
        <div className="w-full lg:w-[380px]">
          <ChatBox roomId={room.roomId} players={players} />
        </div>
      </div>
    </div>
  );
}

export default Game;
