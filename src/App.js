import React, { useState, useEffect, useCallback } from 'react';

const config = {
  API_BASE_URL: process.env.NODE_ENV === 'production' 
    ? `https://${process.env.REACT_APP_CODESPACE_NAME}-3001.app.github.dev/api`
    : `https://verbose-goldfish-7vr4r4v97v6w2rr9r-3001.app.github.dev/api`,
  UPLOAD_URL: process.env.NODE_ENV === 'production'
    ? `https://${process.env.REACT_APP_CODESPACE_NAME}-5000.app.github.dev`
    : `https://verbose-goldfish-7vr4r4v97v6w2rr9r-5000.app.github.dev`
};

const API_BASE_URL = config.API_BASE_URL;

const styles = `
* { margin: 0; padding: 0; box-sizing: border-box; }
body { margin: 0; background: #000; font-family: 'Inter', system-ui, sans-serif; }
.app { background: linear-gradient(135deg, #000 0%, #111 50%, #000 100%); color: #fff; min-height: 100vh; display: flex; flex-direction: column; }

/* Header Styles */
.header { 
    background: rgba(17,17,17,0.95); 
    border-bottom: 1px solid #333; 
    padding: 0.35rem 0; 
    position: sticky; 
    top: 0; 
    z-index: 100; 
    backdrop-filter: blur(10px);
    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
}
.header-content { 
    max-width: 1200px; 
    margin: 0 auto; 
    padding: 0 1rem; 
    display: flex; 
    align-items: center; 
    gap: 1rem;
    height: 48px;
}
.logo-text { 
    margin: 0; 
    font-size: 1.2rem; 
    font-weight: 800; 
    background: linear-gradient(135deg, #e50914, #f40612); 
    -webkit-background-clip: text; 
    -webkit-text-fill-color: transparent; 
    margin-right: auto; 
    white-space: nowrap;
    letter-spacing: -0.5px;
}
.search-form { 
    display: flex; 
    gap: 0.5rem; 
    max-width: 400px; 
    min-width: 200px;
    height: 36px;
}
.search-input { 
    flex: 1; 
    height: 36px; 
    padding: 0 12px; 
    background: rgba(34,34,34,0.8); 
    border: 1px solid #444; 
    border-radius: 6px; 
    color: #fff; 
    font-size: 13px; 
    min-width: 120px;
    transition: all 0.2s ease;
}
.search-input:focus { 
    outline: none; 
    border-color: #e50914; 
    background: rgba(34,34,34,1);
    box-shadow: 0 0 0 2px rgba(229,9,20,0.2);
}
.search-button, .reset-button { 
    height: 36px; 
    padding: 0 16px; 
    border: none; 
    border-radius: 6px; 
    cursor: pointer; 
    font-weight: 600; 
    font-size: 12px; 
    text-transform: uppercase; 
    letter-spacing: 0.3px; 
    white-space: nowrap;
    transition: all 0.2s ease;
}
.search-button { 
    background: #e50914; 
    color: #fff; 
    min-width: 70px;
    box-shadow: 0 2px 4px rgba(229,9,20,0.2);
}
.search-button:hover { 
    background: #f40612;
    transform: translateY(-1px);
    box-shadow: 0 4px 8px rgba(229,9,20,0.3);
}
.reset-button { 
    background: rgba(51,51,51,0.8); 
    color: #fff; 
    font-size: 11px; 
    min-width: 60px;
}
.reset-button:hover { 
    background: rgba(68,68,68,1);
    transform: translateY(-1px);
}

/* Main Content */
.main { flex: 1; padding: 0.4rem 0; }
.container { max-width: 1200px; margin: 0 auto; padding: 0 0.75rem; }
.section-header { margin-bottom: 0.5rem; text-align: center; }
.movie-count { color: #ccc; font-size: 0.95rem; font-weight: 600; }

/* Enhanced Movie Grid */
.movie-grid { 
    display: grid; 
    grid-template-columns: repeat(5, 1fr); 
    gap: 1.2rem; 
    margin-bottom: 2rem; 
}

/* Enhanced Movie Cards */
.movie-card { 
    background: linear-gradient(145deg, #1a1a1a, #222); 
    border-radius: 12px; 
    overflow: hidden; 
    cursor: pointer; 
    position: relative; 
    transition: all 0.3s ease;
    border: 1px solid #333;
}
.movie-card:hover { 
    background: linear-gradient(145deg, #222, #333); 
    transform: translateY(-6px); 
    box-shadow: 0 12px 40px rgba(229,9,20,0.4);
    border-color: #e50914;
}

/* Video Preview Container */
.video-container { 
    position: relative; 
    overflow: hidden; 
    padding-top: 56.25%; /* 16:9 aspect ratio */
    background: #000;
}
.video-preview { 
    position: absolute; 
    top: 0; 
    left: 0; 
    width: 100%; 
    height: 100%; 
    object-fit: cover;
    opacity: 0;
    transition: opacity 0.3s ease;
}
.video-preview.loaded { opacity: 1; }
.video-poster { 
    position: absolute; 
    top: 0; 
    left: 0; 
    width: 100%; 
    height: 100%; 
    object-fit: cover; 
    transition: opacity 0.3s ease;
}
.video-poster.loading { opacity: 0.7; }
.video-poster.loaded { opacity: 1; }

/* Fallback Placeholder */
.poster-placeholder { 
    position: absolute; 
    top: 0; 
    left: 0; 
    width: 100%; 
    height: 100%; 
    display: flex; 
    align-items: center; 
    justify-content: center; 
    background: linear-gradient(135deg, #222, #333); 
}
.poster-placeholder-content { text-align: center; color: #888; }
.poster-placeholder-icon { font-size: 2.5rem; margin-bottom: 0.5rem; }
.poster-placeholder-text { font-size: 0.9rem; padding: 0 1rem; }

/* Video Overlay Elements */
.video-overlay { 
    position: absolute; 
    top: 0; 
    left: 0; 
    right: 0; 
    bottom: 0; 
    background: linear-gradient(
        to bottom, 
        rgba(0,0,0,0.3) 0%, 
        rgba(0,0,0,0.1) 30%, 
        rgba(0,0,0,0.1) 70%, 
        rgba(0,0,0,0.8) 100%
    ); 
    display: flex; 
    flex-direction: column; 
    justify-content: space-between; 
    opacity: 0; 
    transition: opacity 0.3s ease;
    padding: 1rem;
}
.movie-card:hover .video-overlay { opacity: 1; }

/* Duration Badge */
.duration-badge { 
    align-self: flex-end;
    background: rgba(0,0,0,0.85); 
    color: #fff; 
    padding: 4px 10px; 
    border-radius: 4px; 
    font-size: 11px; 
    font-weight: 600;
    letter-spacing: 0.3px;
    border: 1px solid rgba(255,255,255,0.15);
    backdrop-filter: blur(4px);
}

/* Play Button */
.play-button-container {
    display: flex;
    justify-content: center;
    align-items: center;
}
.play-button { 
    padding: 12px 20px; 
    background: linear-gradient(135deg, #e50914, #f40612); 
    color: white; 
    border: none; 
    border-radius: 25px; 
    cursor: pointer; 
    font-size: 14px; 
    font-weight: bold;
    display: flex;
    align-items: center;
    gap: 8px;
    transition: all 0.3s ease;
    box-shadow: 0 4px 15px rgba(229,9,20,0.3);
}
.play-button:hover { 
    background: linear-gradient(135deg, #f40612, #e50914); 
    transform: scale(1.05); 
    box-shadow: 0 6px 20px rgba(229,9,20,0.5);
}
.play-button:disabled { 
    opacity: 0.7; 
    cursor: not-allowed; 
    transform: none; 
    box-shadow: none;
}

/* Enhanced Movie Info */
.movie-info { 
    padding: 0.6rem 0.8rem; 
    background: linear-gradient(135deg, rgba(26,26,26,0.95), rgba(34,34,34,0.95));
}
.movie-title { 
    font-size: 0.9rem; 
    font-weight: 600; 
    color: #fff; 
    margin-bottom: 0.4rem; 
    line-height: 1.2;
    overflow: hidden;
    display: -webkit-box;
    -webkit-line-clamp: 1;
    -webkit-box-orient: vertical;
    white-space: nowrap;
    text-overflow: ellipsis;
}

/* Video Metadata */
.video-metadata {
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
    gap: 0.4rem;
}
.metadata-row {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    font-size: 0.75rem;
}
.upload-date { 
    color: #aaa; 
    font-size: 0.7rem; 
}
.views-count { 
    color: #4CAF50; 
    font-size: 0.7rem; 
    font-weight: 600;
}
.video-duration { 
    color: #ffd700; 
    font-size: 0.7rem; 
    font-weight: 600;
}
.file-size { 
    color: #2196F3; 
    font-size: 0.7rem; 
}

/* Stats Icons */
.stat-item {
    display: flex;
    align-items: center;
    gap: 4px;
    font-size: 0.75rem;
    color: #ccc;
}
.stat-icon {
    font-size: 0.9rem;
}

/* Pagination */
.pagination { 
    display: flex; 
    justify-content: center; 
    align-items: center; 
    gap: 1.5rem; 
    margin-top: 2rem; 
    padding: 2rem 0;
}
.pagination-button { 
    padding: 12px 24px; 
    background: linear-gradient(135deg, #e50914, #f40612); 
    color: #fff; 
    border: none; 
    border-radius: 8px; 
    cursor: pointer; 
    font-weight: 600; 
    font-size: 14px; 
    text-transform: uppercase; 
    letter-spacing: 0.3px;
    transition: all 0.3s ease;
}
.pagination-button:hover { 
    background: linear-gradient(135deg, #f40612, #e50914); 
    transform: translateY(-2px);
}
.pagination-button.disabled { 
    opacity: 0.4; 
    cursor: not-allowed; 
    background: linear-gradient(135deg, #666, #555); 
    transform: none;
}
.page-info { 
    color: #ccc; 
    font-size: 1rem; 
    font-weight: 500; 
    padding: 0 1rem; 
}

/* Enhanced Video Modal */
.video-modal { 
    position: fixed; 
    top: 0; 
    left: 0; 
    right: 0; 
    bottom: 0; 
    background: rgba(0,0,0,0.95); 
    display: flex; 
    justify-content: center; 
    align-items: center; 
    z-index: 1000; 
    padding: 2rem; 
    backdrop-filter: blur(10px);
}
.video-modal-content { 
    background: linear-gradient(145deg, #111, #222); 
    border-radius: 20px; 
    padding: 2rem; 
    max-width: 95vw; 
    max-height: 95vh; 
    width: 1000px; 
    box-shadow: 0 25px 80px rgba(0,0,0,0.8); 
    border: 2px solid #333;
    position: relative;
}
.video-header { 
    display: flex; 
    justify-content: space-between; 
    align-items: flex-start; 
    margin-bottom: 2rem; 
    gap: 1rem;
}
.video-title-info h2 { 
    color: #fff; 
    font-size: 1.8rem; 
    font-weight: 700; 
    line-height: 1.2;
    margin-bottom: 0.5rem;
}
.video-stats {
    display: flex;
    gap: 1rem;
    font-size: 0.9rem;
    color: #ccc;
}
.video-stat {
    display: flex;
    align-items: center;
    gap: 0.3rem;
}
.close-button { 
    background: rgba(255,255,255,0.1); 
    border: 2px solid #666; 
    color: #fff; 
    font-size: 1.8rem; 
    cursor: pointer; 
    padding: 8px 12px; 
    border-radius: 10px; 
    transition: all 0.3s ease;
    flex-shrink: 0;
}
.close-button:hover { 
    background: #e50914; 
    border-color: #e50914; 
}
.video-player { 
    width: 100%; 
    height: auto; 
    max-height: 70vh; 
    border-radius: 15px; 
    box-shadow: 0 15px 40px rgba(0,0,0,0.6);
    background: #000;
}

/* Loading States */
.loading { 
    text-align: center; 
    font-size: 1.2rem; 
    padding: 4rem 1rem; 
    color: #999; 
}
.loading-spinner { 
    font-size: 2.5rem; 
    animation: spin 1s linear infinite; 
    margin-bottom: 1rem; 
}
@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }

.no-results { text-align: center; padding: 4rem 1rem; color: #999; }
.no-results h3 { color: #e50914; margin-bottom: 1.5rem; font-size: 2rem; }
.no-results p { font-size: 1.1rem; line-height: 1.6; margin-bottom: 1rem; }
.no-results a { 
    color: #e50914; 
    text-decoration: none; 
    font-weight: 600; 
    padding: 12px 24px;
    border: 2px solid #e50914;
    border-radius: 8px;
    display: inline-block;
    transition: all 0.3s ease;
}
.no-results a:hover { 
    background: #e50914;
    transform: translateY(-2px);
}

.footer { background: #111; border-top: 1px solid #333; margin-top: 2rem; }
.footer-content { 
    max-width: 1200px; 
    margin: 0 auto; 
    padding: 1.5rem; 
    text-align: center; 
    color: #666; 
    font-size: 0.9rem; 
}

/* Responsive Design */
@media (min-width: 2560px) {
    /* 4K screens */
    .movie-grid {
        grid-template-columns: repeat(7, 1fr);
    }
    .container {
        max-width: 2400px;
    }
}

@media (min-width: 1920px) and (max-width: 2559px) {
    /* Full HD and 2K screens */
    .movie-grid {
        grid-template-columns: repeat(6, 1fr);
    }
    .container {
        max-width: 1800px;
    }
}

@media (min-width: 1440px) and (max-width: 1919px) {
    /* Large laptops and monitors */
    .movie-grid {
        grid-template-columns: repeat(5, 1fr);
    }
    .container {
        max-width: 1400px;
    }
}

@media (min-width: 1200px) and (max-width: 1439px) {
    /* Standard laptops */
    .movie-grid {
        grid-template-columns: repeat(4, 1fr);
    }
    .container {
        max-width: 1200px;
    }
}

@media (min-width: 992px) and (max-width: 1199px) {
    /* Small laptops */
    .movie-grid {
        grid-template-columns: repeat(3, 1fr);
    }
    .container {
        max-width: 960px;
    }
}

@media (min-width: 768px) and (max-width: 991px) {
    /* Tablets */
    .movie-grid {
        grid-template-columns: repeat(3, 1fr);
        gap: 1rem;
    }
    .container {
        max-width: 720px;
    }
    .movie-info { 
        padding: 0.8rem; 
    }
    .movie-title { 
        font-size: 0.9rem; 
    }
}

@media (min-width: 576px) and (max-width: 767px) {
    /* Large phones and small tablets */
    .header-content { 
        flex-direction: column; 
        gap: 0.75rem; 
        padding: 0.75rem; 
        align-items: stretch;
    }
    .logo-text { 
        font-size: 1.4rem; 
        text-align: center;
        margin-right: 0;
        margin-bottom: 0.5rem;
    }
    .search-form { max-width: none; }
    .movie-grid { 
        grid-template-columns: repeat(2, 1fr);
        gap: 1rem; 
    }
    .container {
        max-width: 540px;
    }
    .movie-info { padding: 0.8rem; }
    .movie-title { font-size: 0.9rem; }
    .metadata-row { font-size: 0.75rem; }
    .video-modal-content { 
        padding: 1.5rem;
        width: 95vw;
    }
    .video-header { 
        flex-direction: column; 
        align-items: flex-start;
    }
    .close-button {
        position: absolute;
        top: 1rem;
        right: 1rem;
    }
}

@media (max-width: 575px) {
    /* Mobile phones */
    .movie-grid { 
        grid-template-columns: 1fr; 
        gap: 0.8rem; 
    }
    .container {
        width: 100%;
        padding: 0 0.5rem;
    }
    .movie-card { 
        border-radius: 8px; 
    }
    .movie-info { 
        padding: 0.6rem; 
    }
    .movie-title { 
        font-size: 0.85rem; 
    }
    .video-modal { 
        padding: 0.5rem; 
    }
    .video-modal-content { 
        padding: 0.75rem;
        border-radius: 12px;
    }
    .video-player { 
        max-height: 60vh; 
    }
}
`;

function App() {
  const [movies, setMovies] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalMovies, setTotalMovies] = useState(0);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [selectedVideo, setSelectedVideo] = useState(null);
  const [videoLoading, setVideoLoading] = useState(false);

  useEffect(() => {
    const styleSheet = document.createElement("style");
    styleSheet.innerText = styles;
    document.head.appendChild(styleSheet);
    return () => styleSheet.remove();
  }, []);

  const fetchMovies = useCallback(async (page = 1, search = '') => {
    setLoading(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/videos?page=${page}&limit=24&search=${encodeURIComponent(search)}`
      );
      
      if (!response.ok) throw new Error('Failed to fetch');
      const data = await response.json();
      
      setMovies(data.videos || []);
      setTotalMovies(data.total || 0);
      setHasNextPage(data.hasNext || false);
      setCurrentPage(page);
    } catch (error) {
      console.error('Error:', error);
      setMovies([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMovies(1, '');
  }, [fetchMovies]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchMovies(1, searchTerm);
  };

  const playVideo = async (movieId) => {
    setVideoLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/videos/${movieId}`);
      if (!response.ok) throw new Error('Failed to fetch video');
      
      const metaData = await response.json();
      
      setSelectedVideo({
        ...metaData,
        streamUrl: `${API_BASE_URL}/videos/${movieId}/stream`
      });
      
      console.log(`⚡ Playing: ${metaData.title} (Views: ${metaData.views})`);
    } catch (error) {
      alert('Failed to load video');
    } finally {
      setVideoLoading(false);
    }
  };

  const MovieCard = ({ movie }) => {
    const [imageLoaded, setImageLoaded] = useState(false);
    const [imageError, setImageError] = useState(false);
    const [showVideoPreview, setShowVideoPreview] = useState(false);

    const handleImageLoad = () => {
      setImageLoaded(true);
    };

    const handleImageError = () => {
      setImageError(true);
      setImageLoaded(true);
    };

    const handleMouseEnter = () => {
      // Show video preview on hover (optional)
      setShowVideoPreview(true);
    };

    const handleMouseLeave = () => {
      setShowVideoPreview(false);
    };

    return (
      <div 
        className="movie-card" 
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div className="video-container">
          {!imageError ? (
            <img 
              src={movie.poster} 
              alt={movie.title} 
              className={`video-poster ${imageLoaded ? 'loaded' : 'loading'}`}
              onLoad={handleImageLoad}
              onError={handleImageError}
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="poster-placeholder">
              <div className="poster-placeholder-content">
                <div className="poster-placeholder-icon">🎬</div>
                <div className="poster-placeholder-text">{movie.title}</div>
              </div>
            </div>
          )}

          <div className="video-overlay">
            <div className="duration-badge">
              {movie.duration.includes('.') ? movie.duration.split('.')[0] : movie.duration}
            </div>
            
            <div className="play-button-container">
              <button 
                className="play-button"
                onClick={() => playVideo(movie.id)}
                disabled={videoLoading}
              >
                {videoLoading ? (
                  <>⏳ Loading...</>
                ) : (
                  <>▶️ Play Now</>
                )}
              </button>
            </div>
          </div>
        </div>
        
        <div className="movie-info">
          <h3 className="movie-title">{movie.title}</h3>
          
          <div className="video-metadata">
            <div className="metadata-row">
              <div className="stat-item">
                <span className="stat-icon">📅</span>
                <span className="upload-date">{movie.uploadDate}</span>
              </div>
              <div className="stat-item">
                <span className="stat-icon">👁️</span>
                <span className="views-count">{movie.viewsFormatted}</span>
              </div>
            </div>
            
            <div className="metadata-row">
              <div className="stat-item">
                <span className="stat-icon">⏰</span>
                <span className="video-duration">
                  {movie.duration.includes('.') ? movie.duration.split('.')[0] : movie.duration}
                </span>
              </div>
              <div className="stat-item">
                <span className="stat-icon">💾</span>
                <span className="file-size">{movie.file_size}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="app">
      <header className="header">
        <div className="header-content">
          <h1 className="logo-text">🎬 Maze Cinema</h1>
          <form onSubmit={handleSearch} className="search-form">
            <input
              type="text"
              placeholder="Search your favorite movies..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />
            <button type="submit" className="search-button">Search</button>
          </form>
          <button onClick={() => { setSearchTerm(''); fetchMovies(1, ''); }} className="reset-button">
            All Movies
          </button>
        </div>
      </header>

      <main className="main">
        <div className="container">
          <div className="section-header">
            <p className="movie-count">
              {loading ? 'Loading your cinema collection...' : 
               totalMovies === 0 ? '🔍 No movies found' : 
               `${totalMovies} ${totalMovies === 1 ? 'movie' : 'movies'} found`}
            </p>
          </div>

          {loading ? (
            <div className="loading">
              <div className="loading-spinner">🎬</div>
              <div>Loading your cinema collection...</div>
            </div>
          ) : (
            <>
              <div className="movie-grid">
                {movies.map(movie => (
                  <MovieCard key={movie.id} movie={movie} />
                ))}
              </div>
            </>
          )}

          {movies.length === 0 && !loading && (
            <div className="no-results">
              <h3>🎭 No Movies Found</h3>
              <p>Start building your cinema collection!</p>
              <a href={config.UPLOAD_URL} target="_blank" rel="noopener noreferrer">
                📤 Upload your first video
              </a>
            </div>
          )}
        </div>
      </main>

      {totalMovies > 0 && (
        <div className="pagination">
          <button 
            onClick={() => fetchMovies(currentPage - 1, searchTerm)}
            disabled={currentPage === 1}
            className={`pagination-button ${currentPage === 1 ? 'disabled' : ''}`}
          >
            ← Previous
          </button>
          <span className="page-info">Page {currentPage}</span>
          <button 
            onClick={() => fetchMovies(currentPage + 1, searchTerm)}
            disabled={!hasNextPage}
            className={`pagination-button ${!hasNextPage ? 'disabled' : ''}`}
          >
            Next →
          </button>
        </div>
      )}

      {selectedVideo && (
        <div className="video-modal" onClick={() => setSelectedVideo(null)}>
          <div className="video-modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="video-header">
              <div className="video-title-info">
                <h2>{selectedVideo.title}</h2>
                <div className="video-stats">
                  <div className="video-stat">
                    <span>⏱️</span>
                    <span>{selectedVideo.duration_formatted}</span>
                  </div>
                  <div className="video-stat">
                    <span>👁️</span>
                    <span>{selectedVideo.viewsFormatted}</span>
                  </div>
                  <div className="video-stat">
                    <span>📅</span>
                    <span>{selectedVideo.uploadDate}</span>
                  </div>
                </div>
              </div>
              <button onClick={() => setSelectedVideo(null)} className="close-button">×</button>
            </div>
            <video 
              controls 
              autoPlay
              preload="metadata"
              className="video-player"
              src={selectedVideo.streamUrl}
              poster={selectedVideo.poster}
              playsInline={true}
            >
              Your browser does not support video playback.
            </video>
          </div>
        </div>
      )}

      <footer className="footer">
        <div className="footer-content">
          <p>© 2025 Maze Cinema - Enhanced Video Experience with Views Tracking</p>
        </div>
      </footer>
    </div>
  );
}

export default App;
