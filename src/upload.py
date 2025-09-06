import os
import base64
import json
import hashlib
import tempfile
import subprocess
from datetime import datetime
from flask import Flask, request, render_template_string, redirect, jsonify, Response
from pymongo import MongoClient
from werkzeug.utils import secure_filename
import requests
import math
from PIL import Image
import io

app = Flask(__name__)
app.secret_key = os.environ.get('FLASK_SECRET_KEY', 'maze-cinema-upload-secret-' + os.urandom(16).hex())

# Configuration with smaller chunk size for nginx bypass
MONGODB_URI = os.getenv('MONGODB_URI')
TELEGRAM_BOT_TOKEN = os.getenv('TELEGRAM_BOT_TOKEN')
TELEGRAM_CHAT_ID = os.getenv('TELEGRAM_CHAT_ID')
CODESPACE_NAME = os.getenv('CODESPACE_NAME')
UPLOAD_PORT = os.getenv('UPLOAD_PORT', '5000')

# File upload limits - Much smaller to bypass nginx
CHUNK_SIZE = 5 * 1024 * 1024  # 5MB chunks to stay under nginx limit
MAX_TOTAL_SIZE = 2 * 1024 * 1024 * 1024  # 2GB total limit
ALLOWED_EXTENSIONS = {'mp4', 'avi', 'mov', 'mkv', 'webm', 'm4v', 'flv', 'wmv'}

# Remove Flask's max content length to handle chunked uploads
app.config['MAX_CONTENT_LENGTH'] = None

# MongoDB connection
videos_collection = None
try:
    if MONGODB_URI:
        client = MongoClient(MONGODB_URI)
        client.admin.command('ping')
        db = client['maze_cinema']
        videos_collection = db['videos']
        print("✅ Connected to MongoDB!")
    else:
        print("⚠️ MongoDB URI not provided")
except Exception as e:
    print(f"❌ MongoDB connection error: {e}")
    videos_collection = None

# Telegram Bot API
if TELEGRAM_BOT_TOKEN:
    TELEGRAM_API_BASE = f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}"
else:
    print("❌ TELEGRAM_BOT_TOKEN not provided")
    TELEGRAM_API_BASE = None

def allowed_file(filename):
    """Check if file has allowed extension"""
    return '.' in filename and \
           filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

# Chunked upload storage
upload_sessions = {}

@app.route('/api/upload/start', methods=['POST'])
def start_upload():
    """Start chunked upload session"""
    try:
        data = request.get_json()
        filename = data.get('filename')
        file_size = data.get('file_size')
        title = data.get('title')
        
        if not filename or not file_size or not title:
            return jsonify({'error': 'Missing required fields'}), 400
            
        if not allowed_file(filename):
            return jsonify({'error': 'Invalid file type'}), 400
            
        if file_size > MAX_TOTAL_SIZE:
            return jsonify({'error': f'File too large. Max: {MAX_TOTAL_SIZE//1024//1024}MB'}), 400
        
        # Create upload session
        session_id = hashlib.md5(f"{filename}{title}{datetime.now()}".encode()).hexdigest()[:16]
        
        upload_sessions[session_id] = {
            'filename': secure_filename(filename),
            'file_size': file_size,
            'title': title,
            'chunks_received': 0,
            'total_chunks': math.ceil(file_size / CHUNK_SIZE),
            'temp_file': tempfile.NamedTemporaryFile(delete=False),
            'created_at': datetime.now()
        }
        
        return jsonify({
            'session_id': session_id,
            'chunk_size': CHUNK_SIZE,
            'total_chunks': upload_sessions[session_id]['total_chunks']
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/upload/chunk/<session_id>', methods=['POST'])
def upload_chunk(session_id):
    """Handle individual chunk upload"""
    try:
        if session_id not in upload_sessions:
            return jsonify({'error': 'Invalid session'}), 400
            
        session = upload_sessions[session_id]
        chunk_data = request.files['chunk']
        chunk_number = int(request.form['chunk_number'])
        
        # Write chunk to temp file
        chunk_data.save(session['temp_file'])
        session['chunks_received'] += 1
        
        print(f"📦 Received chunk {chunk_number + 1}/{session['total_chunks']}")
        
        # Check if all chunks received
        if session['chunks_received'] >= session['total_chunks']:
            return jsonify({
                'status': 'complete',
                'chunks_received': session['chunks_received'],
                'total_chunks': session['total_chunks']
            })
        else:
            return jsonify({
                'status': 'continue',
                'chunks_received': session['chunks_received'],
                'total_chunks': session['total_chunks']
            })
            
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/upload/complete/<session_id>', methods=['POST'])
def complete_upload(session_id):
    """Complete upload and process video"""
    try:
        if session_id not in upload_sessions:
            return jsonify({'error': 'Invalid session'}), 400
            
        session = upload_sessions[session_id]
        temp_file_path = session['temp_file'].name
        session['temp_file'].close()
        
        title = session['title']
        
        # Process video (same as before)
        duration_seconds = get_video_duration(temp_file_path)
        
        # Generate thumbnail
        thumbnail_path = temp_file_path + "_thumb.jpg"
        thumbnail_generated = generate_video_thumbnail(temp_file_path, thumbnail_path)
        
        if not thumbnail_generated:
            thumbnail_generated = create_fallback_thumbnail(title, thumbnail_path)
        
        # Read thumbnail data
        thumbnail_data = None
        if thumbnail_generated and os.path.exists(thumbnail_path):
            with open(thumbnail_path, 'rb') as thumb_file:
                thumbnail_data = base64.b64encode(thumb_file.read()).decode('utf-8')
        
        # Upload to Telegram
        main_message_id, chunk_messages = upload_video_to_telegram(temp_file_path, title, duration_seconds)
        
        if main_message_id and chunk_messages:
            video_id = hashlib.md5(f"{title}{datetime.now()}".encode()).hexdigest()[:12]
            
            video_doc = {
                'video_id': video_id,
                'title': title,
                'main_message_id': main_message_id,
                'total_chunks': len(chunk_messages),
                'chunk_messages': chunk_messages,
                'file_size': session['file_size'],
                'duration_seconds': duration_seconds,
                'upload_date': datetime.now(),
                'has_thumbnail': thumbnail_data is not None
            }
            
            if thumbnail_data:
                video_doc['thumbnail_base64'] = thumbnail_data
            
            # Save to MongoDB
            mongodb_saved = False
            if videos_collection is not None:
                try:
                    videos_collection.insert_one(video_doc)
                    mongodb_saved = True
                except Exception as mongo_error:
                    print(f"❌ MongoDB save error: {mongo_error}")
            
            # Cleanup
            os.remove(temp_file_path)
            if os.path.exists(thumbnail_path):
                os.remove(thumbnail_path)
            del upload_sessions[session_id]
            
            return jsonify({
                'status': 'success',
                'video_id': video_id,
                'title': title,
                'thumbnail': f"data:image/jpeg;base64,{thumbnail_data}" if thumbnail_data else None,
                'mongodb_saved': mongodb_saved
            })
        else:
            # Cleanup on failure
            os.remove(temp_file_path)
            if os.path.exists(thumbnail_path):
                os.remove(thumbnail_path)
            del upload_sessions[session_id]
            
            return jsonify({'error': 'Upload to Telegram failed'}), 500
            
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# Keep existing functions (get_video_duration, generate_video_thumbnail, etc.)
def get_video_duration(video_path):
    """Get video duration using ffprobe"""
    try:
        cmd = [
            'ffprobe', '-v', 'quiet', '-show_entries', 'format=duration',
            '-of', 'default=noprint_wrappers=1:nokey=1', video_path
        ]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        if result.returncode == 0 and result.stdout.strip():
            return float(result.stdout.strip())
        return 7200
    except Exception as e:
        print(f"⚠️ Could not determine video duration: {e}")
        return 7200

def generate_video_thumbnail(video_path, output_path, timestamp="00:00:01"):
    """Generate thumbnail from video using ffmpeg"""
    try:
        cmd = [
            'ffmpeg', '-i', video_path, '-ss', timestamp, '-vframes', '1',
            '-vf', 'scale=300:450:force_original_aspect_ratio=decrease,pad=300:450:(ow-iw)/2:(oh-ih)/2',
            '-y', output_path
        ]
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
        
        if result.returncode == 0 and os.path.exists(output_path):
            return True
        else:
            print(f"❌ FFmpeg error: {result.stderr}")
            return False
    except Exception as e:
        print(f"❌ Thumbnail generation error: {e}")
        return False

def create_fallback_thumbnail(title, output_path):
    """Create a fallback thumbnail with movie title"""
    try:
        from PIL import Image, ImageDraw, ImageFont
        
        img = Image.new('RGB', (300, 450), color='#1a1a1a')
        draw = ImageDraw.Draw(img)
        
        try:
            font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 24)
        except:
            font = ImageFont.load_default()
        
        draw.text((150, 180), "🎬", fill='#e50914', anchor="mm", font=font)
        
        title_lines = []
        words = title.split()
        current_line = ""
        
        for word in words:
            test_line = current_line + " " + word if current_line else word
            bbox = draw.textbbox((0, 0), test_line, font=font)
            if bbox[2] - bbox[0] <= 280:
                current_line = test_line
            else:
                if current_line:
                    title_lines.append(current_line)
                current_line = word
        
        if current_line:
            title_lines.append(current_line)
        
        title_lines = title_lines[:3]
        
        y_start = 220
        for i, line in enumerate(title_lines):
            draw.text((150, y_start + i * 30), line, fill='#ffffff', anchor="mm", font=font)
        
        img.save(output_path, "JPEG", quality=85)
        return True
        
    except Exception as e:
        print(f"❌ Fallback thumbnail error: {e}")
        return False

# Telegram functions (same as before)
def send_telegram_message(text, reply_to_message_id=None):
    if not TELEGRAM_API_BASE or not TELEGRAM_CHAT_ID:
        return {'ok': False, 'error': 'Telegram configuration missing'}
        
    url = f"{TELEGRAM_API_BASE}/sendMessage"
    data = {'chat_id': TELEGRAM_CHAT_ID, 'text': text}
    if reply_to_message_id:
        data['reply_to_message_id'] = reply_to_message_id
    
    try:
        response = requests.post(url, data=data, timeout=30)
        return response.json()
    except Exception as e:
        print(f"❌ Error sending message: {e}")
        return {'ok': False, 'error': str(e)}

def send_telegram_document(file_data, filename, reply_to_message_id=None):
    if not TELEGRAM_API_BASE or not TELEGRAM_CHAT_ID:
        return {'ok': False, 'error': 'Telegram configuration missing'}
        
    url = f"{TELEGRAM_API_BASE}/sendDocument"
    files = {'document': (filename, file_data, 'application/octet-stream')}
    data = {'chat_id': TELEGRAM_CHAT_ID}
    if reply_to_message_id:
        data['reply_to_message_id'] = reply_to_message_id
    
    try:
        response = requests.post(url, files=files, data=data, timeout=120)
        return response.json()
    except Exception as e:
        print(f"❌ Error sending document: {e}")
        return {'ok': False, 'error': str(e)}

def upload_video_to_telegram(video_path, title, duration_seconds):
    try:
        file_size = os.path.getsize(video_path)
        chunk_size = 4*1024*1024
        total_chunks = math.ceil(file_size / chunk_size)
        
        main_message_text = f"🎬 {title}\n📊 Chunks: {total_chunks}\n📁 Size: {file_size//1024//1024} MB\n⏱️ Duration: {int(duration_seconds//60)}m {int(duration_seconds%60)}s"
        main_response = send_telegram_message(main_message_text)
        
        if not main_response.get('ok'):
            raise Exception(f"Failed to send main message: {main_response.get('error', 'Unknown error')}")
            
        main_message_id = main_response['result']['message_id']
        
        chunk_messages = []
        with open(video_path, 'rb') as video_file:
            chunk_index = 0
            while True:
                chunk_data = video_file.read(chunk_size)
                if not chunk_data:
                    break
                    
                chunk_filename = f"chunk_{chunk_index}.bin"
                chunk_response = send_telegram_document(
                    file_data=chunk_data,
                    filename=chunk_filename,
                    reply_to_message_id=main_message_id
                )
                
                if chunk_response.get('ok'):
                    chunk_messages.append({
                        'chunk_index': chunk_index,
                        'message_id': chunk_response['result']['message_id'],
                        'file_id': chunk_response['result']['document']['file_id'],
                        'file_size': len(chunk_data),
                        'type': 'document'
                    })
                    print(f"✅ Chunk {chunk_index+1} uploaded successfully")
                
                chunk_index += 1
                
        return main_message_id, chunk_messages
        
    except Exception as e:
        print(f"❌ Upload error: {e}")
        return None, None

@app.route('/')
def upload_form():
    try:
        total_videos = videos_collection.count_documents({}) if videos_collection is not None else 0
    except:
        total_videos = 0
    
    # Updated HTML with chunked upload JavaScript
    upload_html = f"""
    <!DOCTYPE html>
    <html>
    <head>
        <title>Maze Cinema - Chunked Upload</title>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
            * {{ margin: 0; padding: 0; box-sizing: border-box; }}
            body {{ 
                font-family: 'Arial', sans-serif; 
                background: linear-gradient(135deg, #000, #111); 
                color: #fff; 
                min-height: 100vh; 
                display: flex; 
                align-items: center; 
                justify-content: center; 
            }}
            .container {{ 
                background: rgba(17,17,17,0.95); 
                padding: 40px; 
                border-radius: 20px; 
                max-width: 600px; 
                width: 90%; 
                border: 1px solid #333; 
                box-shadow: 0 20px 60px rgba(0,0,0,0.5);
            }}
            h1 {{ 
                color: #e50914; 
                text-align: center; 
                margin-bottom: 30px; 
                font-size: 2rem;
            }}
            .stats {{ 
                background: rgba(229,9,20,0.1); 
                padding: 20px; 
                border-radius: 10px; 
                margin-bottom: 30px; 
                text-align: center; 
                border: 1px solid rgba(229,9,20,0.3);
            }}
            .stats h3 {{ color: #e50914; font-size: 2rem; margin-bottom: 5px; }}
            .form-group {{ margin-bottom: 20px; }}
            label {{ 
                display: block; 
                margin-bottom: 8px; 
                font-weight: bold; 
                color: #fff;
            }}
            input[type="text"], input[type="file"] {{ 
                width: 100%; 
                padding: 12px; 
                background: rgba(34,34,34,0.8); 
                border: 2px solid #444; 
                border-radius: 8px; 
                color: #fff; 
                font-size: 16px;
            }}
            input:focus {{ outline: none; border-color: #e50914; }}
            button {{ 
                background: linear-gradient(135deg, #e50914, #f40612);
                color: #fff; 
                padding: 15px 30px; 
                border: none; 
                border-radius: 10px; 
                cursor: pointer; 
                font-size: 16px; 
                width: 100%; 
                font-weight: bold;
            }}
            button:disabled {{ opacity: 0.6; cursor: not-allowed; }}
            .progress {{ 
                display: none; 
                margin-top: 20px; 
                text-align: center; 
            }}
            .progress-bar {{
                width: 100%;
                height: 20px;
                background: rgba(0,0,0,0.3);
                border-radius: 10px;
                overflow: hidden;
                margin: 10px 0;
            }}
            .progress-fill {{
                height: 100%;
                background: linear-gradient(90deg, #e50914, #f40612);
                width: 0%;
                transition: width 0.3s ease;
            }}
            .success {{ 
                display: none; 
                background: rgba(76,175,80,0.1); 
                padding: 20px; 
                border-radius: 10px; 
                border: 2px solid #4CAF50; 
                text-align: center;
            }}
            .thumbnail {{ 
                max-width: 150px; 
                border-radius: 8px; 
                margin: 10px; 
            }}
        </style>
    </head>
    <body>
        <div class="container">
            <h1>🎬 Maze Cinema - Chunked Upload</h1>
            
            <div class="stats">
                <h3>{total_videos}</h3>
                <p>Videos in Library</p>
            </div>
            
            <div id="uploadForm">
                <div class="form-group">
                    <label>🎭 Video Title:</label>
                    <input type="text" id="title" placeholder="Enter video title..." required>
                </div>
                
                <div class="form-group">
                    <label>📹 Video File (Max: 2GB):</label>
                    <input type="file" id="videoFile" accept="video/*" required>
                </div>
                
                <button onclick="startUpload()" id="uploadBtn">🚀 Upload Video</button>
            </div>
            
            <div class="progress" id="progress">
                <h3>📤 Uploading Video...</h3>
                <div class="progress-bar">
                    <div class="progress-fill" id="progressFill"></div>
                </div>
                <p id="progressText">Preparing upload...</p>
            </div>
            
            <div class="success" id="success">
                <h2>🎉 Upload Successful!</h2>
                <div id="successContent"></div>
                <button onclick="location.reload()" style="margin-top: 20px;">📤 Upload Another Video</button>
            </div>
        </div>
        
        <script>
            async function startUpload() {{
                const title = document.getElementById('title').value;
                const fileInput = document.getElementById('videoFile');
                const file = fileInput.files[0];
                
                if (!title || !file) {{
                    alert('Please fill all fields');
                    return;
                }}
                
                if (file.size > 2 * 1024 * 1024 * 1024) {{
                    alert('File too large. Maximum 2GB allowed.');
                    return;
                }}
                
                document.getElementById('uploadForm').style.display = 'none';
                document.getElementById('progress').style.display = 'block';
                
                try {{
                    // Start upload session
                    const startResponse = await fetch('/api/upload/start', {{
                        method: 'POST',
                        headers: {{'Content-Type': 'application/json'}},
                        body: JSON.stringify({{
                            filename: file.name,
                            file_size: file.size,
                            title: title
                        }})
                    }});
                    
                    const startData = await startResponse.json();
                    if (!startResponse.ok) {{
                        throw new Error(startData.error);
                    }}
                    
                    const sessionId = startData.session_id;
                    const chunkSize = startData.chunk_size;
                    const totalChunks = startData.total_chunks;
                    
                    // Upload chunks
                    for (let i = 0; i < totalChunks; i++) {{
                        const start = i * chunkSize;
                        const end = Math.min(start + chunkSize, file.size);
                        const chunk = file.slice(start, end);
                        
                        const formData = new FormData();
                        formData.append('chunk', chunk);
                        formData.append('chunk_number', i);
                        
                        const chunkResponse = await fetch(`/api/upload/chunk/${{sessionId}}`, {{
                            method: 'POST',
                            body: formData
                        }});
                        
                        const chunkData = await chunkResponse.json();
                        if (!chunkResponse.ok) {{
                            throw new Error(chunkData.error);
                        }}
                        
                        // Update progress
                        const progress = ((i + 1) / totalChunks) * 100;
                        document.getElementById('progressFill').style.width = progress + '%';
                        document.getElementById('progressText').textContent = 
                            `Uploaded chunk ${{i + 1}} of ${{totalChunks}} (${{Math.round(progress)}}%)`;
                    }}
                    
                    // Complete upload
                    document.getElementById('progressText').textContent = 'Processing video and generating thumbnail...';
                    
                    const completeResponse = await fetch(`/api/upload/complete/${{sessionId}}`, {{
                        method: 'POST'
                    }});
                    
                    const completeData = await completeResponse.json();
                    if (!completeResponse.ok) {{
                        throw new Error(completeData.error);
                    }}
                    
                    // Show success
                    document.getElementById('progress').style.display = 'none';
                    document.getElementById('success').style.display = 'block';
                    
                    let successHtml = `
                        <h3>${{completeData.title}}</h3>
                        <p>Video ID: ${{completeData.video_id}}</p>
                        <p>Status: ✅ Upload Complete</p>
                    `;
                    
                    if (completeData.thumbnail) {{
                        successHtml += `<br><img src="${{completeData.thumbnail}}" class="thumbnail" alt="Thumbnail">`;
                    }}
                    
                    document.getElementById('successContent').innerHTML = successHtml;
                    
                }} catch (error) {{
                    alert('Upload failed: ' + error.message);
                    location.reload();
                }}
            }}
        </script>
    </body>
    </html>
    """
    return upload_html

if __name__ == '__main__':
    print(f"🚀 Starting Chunked Upload Server on port {UPLOAD_PORT}")
    print(f"📤 Upload URL: https://{CODESPACE_NAME}-{UPLOAD_PORT}.app.github.dev")
    print(f"📦 Chunk Size: {CHUNK_SIZE//1024//1024}MB")
    print(f"📏 Max File Size: {MAX_TOTAL_SIZE//1024//1024//1024}GB")
    
    app.run(debug=True, host='0.0.0.0', port=int(UPLOAD_PORT))
