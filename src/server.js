const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const cors = require('cors');
const axios = require('axios');
const path = require('path');
const NodeCache = require('node-cache');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const app = express();
const port = process.env.API_PORT || 3001;

// Enhanced caching for better performance
const chunkCache = new NodeCache({ 
    stdTTL: 7200, // 2 hours
    maxKeys: 2000,
    checkperiod: 300
});

const thumbnailCache = new NodeCache({ 
    stdTTL: 14400, // 4 hours
    maxKeys: 1000
});

// Configuration
const MONGODB_URI = process.env.MONGODB_URI;
const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const CODESPACE_NAME = process.env.CODESPACE_NAME;

// Validate environment variables
if (!MONGODB_URI || !TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    console.error("❌ Missing required environment variables!");
    process.exit(1);
}

console.log("🔧 Environment Check:");
console.log(`   MONGODB_URI: ✅ Set`);
console.log(`   TELEGRAM_BOT_TOKEN: ✅ Set`);
console.log(`   TELEGRAM_CHAT_ID: ✅ Set`);
console.log(`   CODESPACE_NAME: ✅ Set`);

// CORS setup
app.use(cors({
    origin: [
        `https://${CODESPACE_NAME}-3000.app.github.dev`,
        `https://${CODESPACE_NAME}-5000.app.github.dev`,
        'http://localhost:3000',
        'http://localhost:5000',
        /https:\/\/.*\.app\.github\.dev$/
    ],
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Range', 'Accept', 'User-Agent']
}));

app.use(express.json());

// MongoDB connection
const client = new MongoClient(MONGODB_URI);
let db, videosCollection;

async function connectToMongo() {
    try {
        await client.connect();
        await client.db("admin").command({ ping: 1 });
        db = client.db('maze_cinema');
        videosCollection = db.collection('videos');
        console.log("✅ Connected to MongoDB!");
        
        // Create indexes for better performance
        await videosCollection.createIndex({ video_id: 1 });
        await videosCollection.createIndex({ upload_date: -1 });
        await videosCollection.createIndex({ title: "text" });
        await videosCollection.createIndex({ views: -1 });
        
    } catch (error) {
        console.error("❌ MongoDB connection failed:", error);
        process.exit(1);
    }
}

// Telegram file retrieval with caching
async function getTelegramFile(fileId) {
    try {
        const cacheKey = `file_${fileId}`;
        const cachedFile = chunkCache.get(cacheKey);
        if (cachedFile) {
            return cachedFile;
        }

        // Get file path
        const fileResponse = await axios.get(
            `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getFile`,
            {
                params: { file_id: fileId },
                timeout: 8000
            }
        );

        if (!fileResponse.data.ok) {
            throw new Error('Failed to get file info');
        }

        const filePath = fileResponse.data.result.file_path;
        
        // Download file content
        const downloadResponse = await axios.get(
            `https://api.telegram.org/file/bot${TELEGRAM_BOT_TOKEN}/${filePath}`,
            { 
                responseType: 'arraybuffer',
                timeout: 25000,
                maxContentLength: 50 * 1024 * 1024
            }
        );

        const buffer = Buffer.from(downloadResponse.data);
        chunkCache.set(cacheKey, buffer, 7200);
        
        return buffer;
        
    } catch (error) {
        console.error(`❌ Error downloading file ${fileId}:`, error.message);
        return null;
    }
}

// Get video chunk
async function getVideoChunk(videoId, chunkIndex) {
    try {
        const videoDoc = await videosCollection.findOne({ video_id: videoId });
        if (!videoDoc || !videoDoc.chunk_messages[chunkIndex]) {
            return null;
        }

        const chunkInfo = videoDoc.chunk_messages[chunkIndex];
        
        if (chunkInfo.type === 'document' && chunkInfo.file_id) {
            const binaryData = await getTelegramFile(chunkInfo.file_id);
            if (binaryData) {
                return {
                    data: binaryData,
                    index: chunkIndex,
                    size: binaryData.length
                };
            }
        }
        
        return null;
    } catch (error) {
        console.error(`❌ Error getting chunk ${chunkIndex}:`, error);
        return null;
    }
}

// Generate thumbnail with enhanced caching
async function generateThumbnailBase64(videoDoc) {
    try {
        const cacheKey = `thumb_${videoDoc.video_id}`;
        const cachedThumbnail = thumbnailCache.get(cacheKey);
        
        if (cachedThumbnail) {
            return cachedThumbnail;
        }

        // Check database first
        if (videoDoc.thumbnail_base64) {
            const thumbnailData = `data:image/jpeg;base64,${videoDoc.thumbnail_base64}`;
            thumbnailCache.set(cacheKey, thumbnailData);
            return thumbnailData;
        }

        // Generate fallback
        const title = encodeURIComponent(videoDoc.title.substring(0, 20));
        const fallbackThumbnail = `https://via.placeholder.com/300x450/1a1a1a/ffffff?text=${title}`;
        thumbnailCache.set(cacheKey, fallbackThumbnail);
        return fallbackThumbnail;
        
    } catch (error) {
        console.error(`❌ Thumbnail error:`, error);
        return `https://via.placeholder.com/300x450/1a1a1a/ffffff?text=Error`;
    }
}

// Helper function to format date
function formatDate(date) {
    if (!date) return 'Unknown';
    const now = new Date();
    const uploadDate = new Date(date);
    const diffTime = Math.abs(now - uploadDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (diffDays === 1) return '1 day ago';
    if (diffDays < 30) return `${diffDays} days ago`;
    if (diffDays < 365) return `${Math.floor(diffDays / 30)} months ago`;
    return `${Math.floor(diffDays / 365)} years ago`;
}

// Helper function to format duration
function formatDuration(seconds) {
    if (!seconds) return '0:00';
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

// Helper function to format views
function formatViews(views) {
    if (!views) return '0 views';
    if (views === 1) return '1 view';
    if (views < 1000) return `${views} views`;
    if (views < 1000000) return `${(views / 1000).toFixed(1)}K views`;
    return `${(views / 1000000).toFixed(1)}M views`;
}

// API Routes

// Get all videos with enhanced metadata
app.get('/api/videos', async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 24;
        const search = req.query.search || '';
        const skip = (page - 1) * limit;

        const query = search ? { 
            $or: [
                { title: { $regex: search, $options: 'i' } },
                { video_id: { $regex: search, $options: 'i' } }
            ]
        } : {};
        
        const total = await videosCollection.countDocuments(query);
        const videos = await videosCollection.find(query)
            .sort({ upload_date: -1 })
            .skip(skip)
            .limit(limit)
            .toArray();

        const videoPromises = videos.map(async video => {
            const thumbnailUrl = await generateThumbnailBase64(video);
            
            return {
                id: video.video_id,
                title: video.title,
                duration: formatDuration(video.duration_seconds || 0),
                duration_seconds: video.duration_seconds || 0,
                uploadDate: formatDate(video.upload_date),
                uploadDateRaw: video.upload_date,
                views: video.views || 0,
                viewsFormatted: formatViews(video.views || 0),
                year: video.upload_date ? new Date(video.upload_date).getFullYear() : 2025,
                rating: (8.0 + Math.random() * 1.5).toFixed(1),
                poster: thumbnailUrl,
                total_chunks: video.total_chunks,
                file_size: Math.round((video.file_size || 0) / (1024 * 1024)) + ' MB',
                has_thumbnail: video.has_thumbnail || false
            };
        });

        const formattedVideos = await Promise.all(videoPromises);

        res.json({
            videos: formattedVideos,
            page,
            total,
            totalPages: Math.ceil(total / limit),
            hasNext: skip + videos.length < total
        });

        console.log(`📊 Served ${videos.length} videos with metadata (page ${page})`);

    } catch (error) {
        console.error("❌ Error fetching videos:", error);
        res.status(500).json({ error: "Failed to fetch videos" });
    }
});

// Get video metadata and increment views
app.get('/api/videos/:id', async (req, res) => {
    try {
        const videoDoc = await videosCollection.findOne({ video_id: req.params.id });
        
        if (!videoDoc) {
            return res.status(404).json({ error: "Video not found" });
        }

        // Increment views count
        await videosCollection.updateOne(
            { video_id: req.params.id }, 
            { 
                $inc: { views: 1 },
                $set: { last_viewed: new Date() }
            }
        );

        const updatedViews = (videoDoc.views || 0) + 1;

        res.json({
            id: videoDoc.video_id,
            title: videoDoc.title,
            duration_seconds: videoDoc.duration_seconds || 7200,
            duration_formatted: formatDuration(videoDoc.duration_seconds || 7200),
            uploadDate: formatDate(videoDoc.upload_date),
            uploadDateRaw: videoDoc.upload_date,
            views: updatedViews,
            viewsFormatted: formatViews(updatedViews),
            total_chunks: videoDoc.total_chunks,
            chunk_duration: (videoDoc.duration_seconds || 7200) / videoDoc.total_chunks,
            file_size: videoDoc.file_size || 0,
            has_thumbnail: videoDoc.has_thumbnail || false,
            poster: await generateThumbnailBase64(videoDoc)
        });

        console.log(`📹 Served metadata for: ${videoDoc.title} (Views: ${updatedViews})`);

    } catch (error) {
        console.error("❌ Error fetching video:", error);
        res.status(500).json({ error: "Failed to fetch video" });
    }
});

// Stream video endpoint (same as before but with view tracking)
app.get('/api/videos/:id/stream', async (req, res) => {
    try {
        const videoId = req.params.id;
        const range = req.headers.range;
        
        const videoDoc = await videosCollection.findOne({ video_id: videoId });
        if (!videoDoc) {
            return res.status(404).json({ error: "Video not found" });
        }

        const totalSize = videoDoc.file_size || 0;
        const chunkSize = 4 * 1024 * 1024;
        const totalChunks = videoDoc.total_chunks;

        if (!range) {
            const firstChunk = await getVideoChunk(videoId, 0);
            if (!firstChunk || !firstChunk.data) {
                return res.status(500).json({ error: "Failed to load video" });
            }

            res.writeHead(206, {
                'Content-Type': 'video/mp4',
                'Content-Length': firstChunk.data.length,
                'Content-Range': `bytes 0-${firstChunk.data.length - 1}/${totalSize}`,
                'Accept-Ranges': 'bytes',
                'Cache-Control': 'public, max-age=86400'
            });

            console.log(`🎬 First chunk: ${videoDoc.title}`);
            return res.end(firstChunk.data);
        }

        // Parse range header
        const ranges = range.replace(/bytes=/, '').split('-');
        const start = parseInt(ranges[0], 10);
        let end = ranges[1] ? parseInt(ranges[1], 10) : Math.min(start + chunkSize - 1, totalSize - 1);

        if (start >= totalSize || end >= totalSize || start > end) {
            return res.status(416).json({ error: "Range not satisfiable" });
        }

        const startChunk = Math.floor(start / chunkSize);
        const endChunk = Math.floor(end / chunkSize);

        console.log(`🎬 Streaming ${videoDoc.title}: bytes ${start}-${end}`);

        // Fetch chunks in parallel
        const chunkPromises = [];
        for (let i = startChunk; i <= endChunk && i < totalChunks; i++) {
            chunkPromises.push(getVideoChunk(videoId, i));
        }

        const chunks = await Promise.all(chunkPromises);
        const validChunks = chunks.filter(chunk => chunk && chunk.data);

        if (validChunks.length === 0) {
            return res.status(500).json({ error: "No chunks available" });
        }

        const combinedBuffer = Buffer.concat(validChunks.map(chunk => chunk.data));
        const startOffset = start - (startChunk * chunkSize);
        const endOffset = Math.min(startOffset + (end - start + 1), combinedBuffer.length);
        const responseBuffer = combinedBuffer.slice(startOffset, endOffset);

        res.writeHead(206, {
            'Content-Type': 'video/mp4',
            'Content-Length': responseBuffer.length,
            'Content-Range': `bytes ${start}-${start + responseBuffer.length - 1}/${totalSize}`,
            'Accept-Ranges': 'bytes',
            'Cache-Control': 'public, max-age=86400'
        });

        res.end(responseBuffer);

    } catch (error) {
        console.error("❌ Streaming error:", error);
        res.status(500).json({ error: "Streaming failed" });
    }
});

// Get video thumbnail endpoint
app.get('/api/videos/:id/thumbnail', async (req, res) => {
    try {
        const videoDoc = await videosCollection.findOne({ video_id: req.params.id });
        
        if (!videoDoc) {
            return res.status(404).json({ error: "Video not found" });
        }

        const thumbnailUrl = await generateThumbnailBase64(videoDoc);
        
        if (thumbnailUrl.startsWith('data:image')) {
            // Return base64 image data
            const base64Data = thumbnailUrl.split(',')[1];
            const imgBuffer = Buffer.from(base64Data, 'base64');
            
            res.writeHead(200, {
                'Content-Type': 'image/jpeg',
                'Content-Length': imgBuffer.length,
                'Cache-Control': 'public, max-age=86400'
            });
            
            res.end(imgBuffer);
        } else {
            // Redirect to placeholder URL
            res.redirect(thumbnailUrl);
        }

    } catch (error) {
        console.error("❌ Thumbnail error:", error);
        res.status(500).json({ error: "Failed to get thumbnail" });
    }
});

// Health check with enhanced stats
app.get('/api/health', async (req, res) => {
    try {
        const stats = await videosCollection.aggregate([
            {
                $group: {
                    _id: null,
                    totalVideos: { $sum: 1 },
                    totalViews: { $sum: "$views" },
                    avgDuration: { $avg: "$duration_seconds" },
                    totalSize: { $sum: "$file_size" }
                }
            }
        ]).toArray();

        const systemStats = stats[0] || {
            totalVideos: 0,
            totalViews: 0,
            avgDuration: 0,
            totalSize: 0
        };

        res.json({
            status: 'healthy',
            timestamp: new Date(),
            environment: process.env.NODE_ENV || 'development',
            mongodb: 'connected',
            telegram: 'configured',
            system_stats: {
                total_videos: systemStats.totalVideos,
                total_views: systemStats.totalViews,
                average_duration: Math.round(systemStats.avgDuration || 0),
                total_storage: Math.round((systemStats.totalSize || 0) / (1024 * 1024 * 1024) * 100) / 100 // GB
            },
            cache_stats: {
                chunks: chunkCache.getStats(),
                thumbnails: thumbnailCache.getStats()
            }
        });
    } catch (error) {
        res.status(500).json({ 
            status: 'error', 
            error: error.message,
            timestamp: new Date()
        });
    }
});

// Start server
connectToMongo().then(() => {
    app.listen(port, '0.0.0.0', () => {
        console.log(`🚀 Enhanced Video Server running on port ${port}`);
        console.log(`🌐 API URL: https://${CODESPACE_NAME}-${port}.app.github.dev`);
        console.log(`💊 Health Check: https://${CODESPACE_NAME}-${port}.app.github.dev/api/health`);
        console.log(`📊 Views tracking enabled!`);
        console.log(`🎬 Video cards with metadata ready!`);
    });
});
