"use client";

import { useState, useEffect, useRef } from "react";

// Top 10 Highest Grossing Movies (as of 2024)
const TOP_10_MOVIES = [
  { rank: 1, title: "Avatar", normalized: "avatar" },
  { rank: 2, title: "Avengers: Endgame", normalized: "avengers endgame" },
  {
    rank: 3,
    title: "Avatar: The Way of Water",
    normalized: "avatar the way of water",
  },
  { rank: 4, title: "Titanic", normalized: "titanic" },
  {
    rank: 5,
    title: "Star Wars: Episode VII - The Force Awakens",
    normalized: "star wars the force awakens",
  },
  {
    rank: 6,
    title: "Avengers: Infinity War",
    normalized: "avengers infinity war",
  },
  {
    rank: 7,
    title: "Spider-Man: No Way Home",
    normalized: "spider man no way home",
  },
  { rank: 8, title: "Jurassic World", normalized: "jurassic world" },
  { rank: 9, title: "The Lion King", normalized: "the lion king" },
  { rank: 10, title: "The Avengers", normalized: "the avengers" },
];

interface Movie {
  id: number;
  title: string;
  year?: string;
  popularity?: number;
  poster_path?: string;
}

interface GameState {
  guessedMovies: Set<number>;
  lives: number;
  gameStatus: "playing" | "won" | "lost";
  wrongGuesses: string[];
}

export default function Home() {
  const [gameState, setGameState] = useState<GameState>({
    guessedMovies: new Set(),
    lives: 3,
    gameStatus: "playing",
    wrongGuesses: [],
  });
  const [input, setInput] = useState("");
  const [suggestions, setSuggestions] = useState<Movie[]>([]);
  const [showHowToPlay, setShowHowToPlay] = useState(true);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [selectedSuggestionIndex, setSelectedSuggestionIndex] = useState(-1);
  const [shakeEffect, setShakeEffect] = useState(false);
  const [victoryShake, setVictoryShake] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Load game state from localStorage on mount
  useEffect(() => {
    const today = new Date().toDateString();
    const savedDate = localStorage.getItem("top10dle_date");

    if (savedDate === today) {
      const savedState = localStorage.getItem("top10dle_state");
      if (savedState) {
        const parsed = JSON.parse(savedState);
        setGameState({
          ...parsed,
          guessedMovies: new Set(parsed.guessedMovies),
        });
        // Don't show how to play if user already played today
        setShowHowToPlay(false);
      }
    } else {
      // New day, reset game
      localStorage.setItem("top10dle_date", today);
      localStorage.removeItem("top10dle_state");
    }
  }, []);

  // Save game state to localStorage
  useEffect(() => {
    if (
      gameState.gameStatus !== "playing" ||
      gameState.guessedMovies.size > 0 ||
      gameState.lives < 3
    ) {
      localStorage.setItem(
        "top10dle_state",
        JSON.stringify({
          ...gameState,
          guessedMovies: Array.from(gameState.guessedMovies),
        })
      );
    }
  }, [gameState]);

  // Handle overflow hidden during shake animations
  useEffect(() => {
    if (shakeEffect || victoryShake) {
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
    } else {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    }

    return () => {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    };
  }, [shakeEffect, victoryShake]);

  // Close suggestions when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      // Check if click is outside input and suggestions
      if (!target.closest(".suggestions-container")) {
        setShowSuggestions(false);
      }
    };

    if (showSuggestions) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showSuggestions]);

  // Fetch movie suggestions from TMDB API
  const fetchMovieSuggestions = async (query: string) => {
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }

    try {
      // Using TMDB API with a demo key (in production, this should be an environment variable)
      const response = await fetch(
        `https://api.themoviedb.org/3/search/movie?api_key=8265bd1679663a7ea12ac168da84d2e8&query=${encodeURIComponent(
          query
        )}&language=en-US&page=1`
      );
      const data = await response.json();

      if (data.results) {
        const movies = data.results
          .filter(
            (movie: any) =>
              movie.poster_path && // Must have poster
              movie.popularity > 1 && // Very minimal popularity check
              movie.release_date // Must have release date
          )
          .slice(0, 20)
          .map((movie: any) => ({
            id: movie.id,
            title: movie.title,
            year: movie.release_date?.split("-")[0],
            popularity: movie.popularity,
            poster_path: movie.poster_path,
          }))
          .sort(
            (a: Movie, b: Movie) => (b.popularity || 0) - (a.popularity || 0)
          )
          .slice(0, 4);

        setSuggestions(movies);
      }
    } catch (error) {
      console.error("Error fetching movies:", error);
      setSuggestions([]);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (input) {
        fetchMovieSuggestions(input);
      } else {
        setSuggestions([]);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [input]);

  const normalizeTitle = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^\w\s]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  };

  const handleGuess = (movieTitle: string) => {
    if (gameState.gameStatus !== "playing") return;

    const normalized = normalizeTitle(movieTitle);

    // Check if this guess was already made (wrong guess)
    if (
      gameState.wrongGuesses.some(
        (guess) => normalizeTitle(guess) === normalized
      )
    ) {
      // Already guessed incorrectly
      return;
    }

    const foundMovie = TOP_10_MOVIES.find(
      (movie) =>
        normalizeTitle(movie.title) === normalized ||
        movie.normalized === normalized
    );

    if (foundMovie) {
      if (gameState.guessedMovies.has(foundMovie.rank)) {
        // Already guessed
        return;
      }

      const newGuessedMovies = new Set(gameState.guessedMovies);
      newGuessedMovies.add(foundMovie.rank);

      const hasWon = newGuessedMovies.size === 10;

      const newGameState: GameState = {
        ...gameState,
        guessedMovies: newGuessedMovies,
        gameStatus: hasWon ? "won" : "playing",
      };

      setGameState(newGameState);

      // Trigger victory shake if user just won
      if (hasWon) {
        setTimeout(() => {
          setVictoryShake(true);
          setTimeout(() => setVictoryShake(false), 800);
        }, 300);
      }
    } else {
      // Wrong guess - trigger shake effect
      setShakeEffect(true);
      setTimeout(() => setShakeEffect(false), 500);

      const newLives = gameState.lives - 1;
      const newWrongGuesses = [...gameState.wrongGuesses, normalized];

      setGameState({
        ...gameState,
        lives: newLives,
        gameStatus: newLives === 0 ? "lost" : "playing",
        wrongGuesses: newWrongGuesses,
      });
    }

    setInput("");
    setSuggestions([]);
    setShowSuggestions(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInput(e.target.value);
    setShowSuggestions(true);
    setSelectedSuggestionIndex(-1);
  };

  const handleSuggestionClick = (movie: Movie) => {
    handleGuess(movie.title);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedSuggestionIndex((prev) =>
        prev < suggestions.length - 1 ? prev + 1 : prev
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedSuggestionIndex((prev) => (prev > 0 ? prev - 1 : -1));
    } else if (e.key === "Enter" && selectedSuggestionIndex >= 0) {
      e.preventDefault();
      const selectedMovie = suggestions[selectedSuggestionIndex];
      if (selectedMovie) {
        const normalized = normalizeTitle(selectedMovie.title);
        const isAlreadyGuessed = TOP_10_MOVIES.some(
          (m) =>
            (normalizeTitle(m.title) === normalized ||
              m.normalized === normalized) &&
            gameState.guessedMovies.has(m.rank)
        );
        if (!isAlreadyGuessed) {
          handleSuggestionClick(selectedMovie);
        }
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedSuggestionIndex >= 0 && suggestions[selectedSuggestionIndex]) {
      const selectedMovie = suggestions[selectedSuggestionIndex];
      const normalized = normalizeTitle(selectedMovie.title);
      const isAlreadyGuessed = TOP_10_MOVIES.some(
        (m) =>
          (normalizeTitle(m.title) === normalized ||
            m.normalized === normalized) &&
          gameState.guessedMovies.has(m.rank)
      );
      if (!isAlreadyGuessed) {
        handleSuggestionClick(selectedMovie);
      }
    } else if (input.trim()) {
      handleGuess(input.trim());
    }
  };

  return (
    <div
      className={`min-h-screen bg-black flex flex-col transition-all ${
        shakeEffect
          ? "animate-shake"
          : victoryShake
          ? "animate-victory-shake"
          : ""
      }`}
      style={{
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
        width: "100%",
        position: "relative",
      }}
    >
      {/* How to Play Modal */}
      {showHowToPlay && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 animate-fadeIn"
          onClick={() => setShowHowToPlay(false)}
        >
          <div
            className="bg-slate-900/95 backdrop-blur-md rounded-2xl shadow-2xl max-w-md w-full p-8 animate-scaleIn border-2 border-slate-700/50"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-3xl font-bold mb-6 text-white text-center">
              🎬 How to Play
            </h2>
            <div className="space-y-4 text-slate-300 text-lg">
              <div className="flex gap-4 items-start bg-slate-800/50 p-4 rounded-xl border border-slate-700/30">
                <span className="text-3xl">🎯</span>
                <div>
                  <p className="font-semibold text-white mb-1">
                    Guess the Top 10
                  </p>
                  <p className="text-sm text-slate-400">
                    Find all answers in today's ranking to win
                  </p>
                </div>
              </div>
              <div className="flex gap-4 items-start bg-slate-800/50 p-4 rounded-xl border border-slate-700/30">
                <span className="text-3xl">❤️</span>
                <div>
                  <p className="font-semibold text-white mb-1">3 Lives Only</p>
                  <p className="text-sm text-slate-400">
                    Each wrong guess costs you one life
                  </p>
                </div>
              </div>
              <div className="flex gap-4 items-start bg-slate-800/50 p-4 rounded-xl border border-slate-700/30">
                <span className="text-3xl">🔄</span>
                <div>
                  <p className="font-semibold text-white mb-1">
                    New Challenge Daily
                  </p>
                  <p className="text-sm text-slate-400">
                    Come back each day for a fresh Top 10 list
                  </p>
                </div>
              </div>
            </div>
            <button
              className="mt-8 w-full bg-gradient-to-r from-emerald-600 to-emerald-500 text-white font-bold py-3 px-6 rounded-xl hover:from-emerald-500 hover:to-emerald-400 transition-all shadow-lg text-lg"
              onClick={() => setShowHowToPlay(false)}
            >
              Let's Play! 🚀
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <header
        className="px-4 py-4 md:py-5"
        style={{ backgroundColor: "#18181b" }}
      >
        <div className="container mx-auto max-w-5xl flex items-center justify-between">
          <h1 className="text-2xl md:text-3xl font-bold text-white tracking-tight">
            TOP10dle
          </h1>
          <button
            onClick={() => setShowHowToPlay(true)}
            className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm transition-all shadow-md"
            aria-label="How to play"
          >
            How to Play
          </button>
        </div>
      </header>

      <div className="flex-1 container mx-auto px-4 py-8 max-w-5xl flex items-stretch">
        <div className="bg-black rounded-2xl p-8 shadow-2xl w-full flex flex-col">
          <p className="text-center text-2xl md:text-4xl font-semibold text-white mt-4 mb-8">
            Top 10 Highest Grossing Movies
          </p>

          {/* Lives Display */}
          <div className="flex justify-center gap-2 mb-8">
            {[...Array(3)].map((_, i) => (
              <span
                key={i}
                className={`text-3xl transition-all duration-300 ${
                  i < gameState.lives
                    ? "opacity-100 scale-100"
                    : "opacity-20 scale-75"
                }`}
              >
                ❤️
              </span>
            ))}
          </div>

          {/* Game Status Message */}
          {gameState.gameStatus === "won" && (
            <div className="text-center mb-8 p-6 bg-gradient-to-r from-emerald-600/20 to-emerald-500/20 border-2 border-emerald-500/30 rounded-2xl shadow-lg backdrop-blur-sm">
              <div className="text-5xl mb-3">🎉</div>
              <h2 className="text-3xl font-bold text-emerald-400 mb-2">
                Victory!
              </h2>
              <p className="text-slate-200 text-lg">
                You completed today's challenge! Check back tomorrow for a new
                Top 10
              </p>
            </div>
          )}

          {gameState.gameStatus === "lost" && (
            <div className="text-center mb-8 p-6 bg-slate-800/30 border-2 border-slate-700/50 rounded-2xl shadow-lg backdrop-blur-sm">
              <div className="text-5xl mb-3">💔</div>
              <h2 className="text-3xl font-bold text-slate-200 mb-2">
                Game Over
              </h2>
              <p className="text-lg">
                <span className="text-red-500 font-bold text-xl">
                  Out of lives!
                </span>{" "}
                <span className="text-slate-400">Try again tomorrow</span>
              </p>
            </div>
          )}

          {/* Input Form */}
          {gameState.gameStatus === "playing" && (
            <div className="mb-8 relative suggestions-container">
              <form onSubmit={handleSubmit}>
                <div className="relative">
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    onFocus={() => setShowSuggestions(true)}
                    placeholder="Type your guess..."
                    className="w-full px-5 py-4 text-base border-2 border-slate-700/50 rounded-xl focus:outline-none focus:border-emerald-500/50 bg-slate-800/50 text-white placeholder-slate-500 transition-all shadow-lg"
                    autoComplete="off"
                  />
                  <button
                    type="submit"
                    className="absolute right-2 top-1/2 -translate-y-1/2 bg-gradient-to-r from-emerald-600 to-emerald-500 text-white px-6 py-2 rounded-lg text-sm font-semibold hover:from-emerald-500 hover:to-emerald-400 transition-all shadow-lg"
                  >
                    Enter
                  </button>
                </div>
              </form>

              {/* Autocomplete Suggestions */}
              {showSuggestions && suggestions.length > 0 && (
                <div className="absolute z-10 w-full mt-2 bg-slate-800/95 backdrop-blur-sm border-2 border-slate-600/50 rounded-lg shadow-2xl max-h-96 overflow-y-auto">
                  {suggestions.map((movie, index) => {
                    const normalized = normalizeTitle(movie.title);
                    const isAlreadyGuessedCorrect = TOP_10_MOVIES.some(
                      (m) =>
                        (normalizeTitle(m.title) === normalized ||
                          m.normalized === normalized) &&
                        gameState.guessedMovies.has(m.rank)
                    );
                    const isAlreadyGuessedWrong = gameState.wrongGuesses.some(
                      (guess) => normalizeTitle(guess) === normalized
                    );
                    const isAlreadyGuessed =
                      isAlreadyGuessedCorrect || isAlreadyGuessedWrong;
                    const isSelected = index === selectedSuggestionIndex;
                    const posterUrl = movie.poster_path
                      ? `https://image.tmdb.org/t/p/w92${movie.poster_path}`
                      : null;

                    return (
                      <button
                        key={movie.id}
                        className={`w-full text-left px-3 py-2.5 transition-colors border-b border-slate-700/50 last:border-b-0 ${
                          isSelected ? "bg-slate-700" : "hover:bg-slate-700/50"
                        } ${
                          isAlreadyGuessed
                            ? "opacity-60 cursor-not-allowed bg-slate-800/50"
                            : ""
                        }`}
                        onClick={() =>
                          !isAlreadyGuessed && handleSuggestionClick(movie)
                        }
                        disabled={isAlreadyGuessed}
                      >
                        <div className="flex items-center gap-3">
                          {posterUrl ? (
                            <img
                              src={posterUrl}
                              alt={movie.title}
                              className="w-12 h-18 object-cover rounded flex-shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-18 bg-slate-900/50 rounded flex items-center justify-center flex-shrink-0">
                              <span className="text-xs text-slate-500">
                                No poster
                              </span>
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="text-white text-sm font-medium truncate">
                              {movie.title}
                              {isAlreadyGuessed && (
                                <span
                                  className={`ml-2 text-xs font-semibold ${
                                    isAlreadyGuessedCorrect
                                      ? "text-emerald-400"
                                      : "text-slate-400"
                                  }`}
                                >
                                  Already guessed
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-0.5">
                              {movie.year && (
                                <span className="text-xs text-slate-400">
                                  {movie.year}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Top 10 Grid - 5x2 Layout */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
            {/* Left Column - Ranks 1-5 */}
            <div className="space-y-2">
              {TOP_10_MOVIES.slice(0, 5).map((movie) => {
                const isGuessed = gameState.guessedMovies.has(movie.rank);

                return (
                  <div
                    key={movie.rank}
                    className={`p-4 border-2 rounded-xl transition-all duration-300 h-[72px] flex items-center ${
                      isGuessed
                        ? "bg-gradient-to-r from-emerald-600 to-emerald-500 border-emerald-500/50 shadow-lg animate-reveal"
                        : "bg-slate-800/50 border-slate-700/50 shadow-md"
                    }`}
                  >
                    <div className="flex items-center gap-3 w-full">
                      <div
                        className={`flex items-center justify-center min-w-[40px] h-8 rounded font-bold text-sm ${
                          isGuessed
                            ? "text-white"
                            : gameState.gameStatus !== "playing"
                            ? "text-slate-400"
                            : "text-slate-500"
                        }`}
                      >
                        {movie.rank}.
                      </div>
                      <div
                        className={`text-base font-medium flex-1 ${
                          isGuessed
                            ? "text-white"
                            : gameState.gameStatus !== "playing"
                            ? "text-slate-400"
                            : "text-slate-500"
                        }`}
                      >
                        {isGuessed ? (
                          movie.title
                        ) : gameState.gameStatus !== "playing" ? (
                          movie.title
                        ) : (
                          <span className="tracking-widest">
                            {movie.title.split("").map((char, idx) => (
                              <span key={idx}>
                                {char === " "
                                  ? "\u00A0"
                                  : /[a-zA-Z]/.test(char)
                                  ? "_"
                                  : char}
                              </span>
                            ))}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right Column - Ranks 6-10 */}
            <div className="space-y-2">
              {TOP_10_MOVIES.slice(5, 10).map((movie) => {
                const isGuessed = gameState.guessedMovies.has(movie.rank);

                return (
                  <div
                    key={movie.rank}
                    className={`p-4 border-2 rounded-xl transition-all duration-300 h-[72px] flex items-center ${
                      isGuessed
                        ? "bg-gradient-to-r from-emerald-600 to-emerald-500 border-emerald-500/50 shadow-lg animate-reveal"
                        : "bg-slate-800/50 border-slate-700/50 shadow-md"
                    }`}
                  >
                    <div className="flex items-center gap-3 w-full">
                      <div
                        className={`flex items-center justify-center min-w-[40px] h-8 rounded font-bold text-sm ${
                          isGuessed
                            ? "text-white"
                            : gameState.gameStatus !== "playing"
                            ? "text-slate-400"
                            : "text-slate-500"
                        }`}
                      >
                        {movie.rank}.
                      </div>
                      <div
                        className={`text-base font-medium flex-1 ${
                          isGuessed
                            ? "text-white"
                            : gameState.gameStatus !== "playing"
                            ? "text-slate-400"
                            : "text-slate-500"
                        }`}
                      >
                        {isGuessed ? (
                          movie.title
                        ) : gameState.gameStatus !== "playing" ? (
                          movie.title
                        ) : (
                          <span className="tracking-widest">
                            {movie.title.split("").map((char, idx) => (
                              <span key={idx}>
                                {char === " "
                                  ? "\u00A0"
                                  : /[a-zA-Z]/.test(char)
                                  ? "_"
                                  : char}
                              </span>
                            ))}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer
        className="py-6 text-center"
        style={{ backgroundColor: "#18181b" }}
      >
        <p className="text-sm text-slate-500">© DailyPlay Studios 2025</p>
      </footer>

      <style jsx>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        @keyframes reveal {
          from {
            opacity: 0;
            transform: translateY(-4px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes shake {
          0%,
          100% {
            transform: translateX(0);
          }
          25% {
            transform: translateX(-3px);
          }
          75% {
            transform: translateX(3px);
          }
        }
        @keyframes victoryShake {
          0% {
            transform: translateY(0);
          }
          15% {
            transform: translateY(-8px);
          }
          30% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(0);
          }
          65% {
            transform: translateY(-8px);
          }
          80% {
            transform: translateY(0);
          }
          100% {
            transform: translateY(0);
          }
        }
        .animate-fadeIn {
          animation: fadeIn 0.15s ease-out;
        }
        .animate-scaleIn {
          animation: scaleIn 0.2s ease-out;
        }
        .animate-reveal {
          animation: reveal 0.3s ease-out;
        }
        .animate-shake {
          animation: shake 0.3s ease-in-out;
        }
        .animate-victory-shake {
          animation: victoryShake 0.8s ease-in-out;
        }
      `}</style>
    </div>
  );
}
