import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Camera, MapPin, Upload, AlertCircle, CheckCircle2, RefreshCw, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [capturedImage, setCapturedImage] = useState<Blob | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const startCamera = async () => {
    setError(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err: any) {
      console.error("Error accessing camera:", err);
      setError("Could not access camera. Please ensure permissions are granted.");
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  };

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, []);

  const getLocation = (): Promise<{ latitude: number; longitude: number }> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation is not supported by your browser"));
      } else {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            resolve({
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            });
          },
          (err) => {
            reject(new Error(`Geolocation error: ${err.message}`));
          },
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
      }
    });
  };

  const captureImage = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    setIsLocating(true);
    setError(null);

    try {
      // 1. Get Location first to ensure we have it before capturing
      const loc = await getLocation();
      setLocation(loc);

      // 2. Capture Image
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          if (blob) {
            setCapturedImage(blob);
            setImagePreview(URL.createObjectURL(blob));
            stopCamera();
          }
        }, 'image/jpeg', 0.9);
      }
    } catch (err: any) {
      setError(err.message || "Failed to capture image or location.");
    } finally {
      setIsLocating(false);
    }
  };

  const uploadData = async () => {
    if (!capturedImage || !location) return;

    setIsUploading(true);
    setError(null);

    const formData = new FormData();
    // The prompt says "for data as file image latitude and longitude"
    // We will append image as 'image' and 'file' just in case the API expects 'file'
    formData.append('image', capturedImage, 'capture.jpg');
    formData.append('file', capturedImage, 'capture.jpg');
    formData.append('latitude', location.latitude.toString());
    formData.append('longitude', location.longitude.toString());

    try {
      const response = await fetch('https://yolo-backend-server.onrender.com/detect', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Upload failed with status: ${response.status}`);
      }

      const result = await response.json();
      setUploadResult(result);
    } catch (err: any) {
      setError(err.message || "Failed to upload data.");
    } finally {
      setIsUploading(false);
    }
  };

  const reset = () => {
    setCapturedImage(null);
    setImagePreview(null);
    setLocation(null);
    setUploadResult(null);
    setError(null);
    startCamera();
  };

  return (
    <div className="min-h-screen bg-black text-white flex flex-col relative overflow-hidden">
      {/* Header */}
      <header className="p-4 z-10 bg-gradient-to-b from-black/80 to-transparent absolute top-0 w-full flex justify-between items-center">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Camera className="w-6 h-6" />
          GeoCapture
        </h1>
        {imagePreview && !uploadResult && (
          <button onClick={reset} className="p-2 bg-white/20 rounded-full backdrop-blur-md">
            <X className="w-5 h-5" />
          </button>
        )}
      </header>

      {/* Main Content Area */}
      <main className="flex-1 relative flex flex-col justify-center items-center">
        
        {/* Camera View */}
        {!imagePreview && (
          <div className="absolute inset-0 w-full h-full bg-zinc-900 flex items-center justify-center">
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              muted 
              className="w-full h-full object-cover"
            />
            {isLocating && (
              <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center backdrop-blur-sm z-10">
                <RefreshCw className="w-10 h-10 animate-spin text-blue-500 mb-4" />
                <p className="text-lg font-medium">Acquiring high-accuracy location...</p>
              </div>
            )}
          </div>
        )}

        {/* Image Preview */}
        {imagePreview && (
          <div className="absolute inset-0 w-full h-full">
            <img 
              src={imagePreview} 
              alt="Captured" 
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/40" />
          </div>
        )}

        {/* Hidden Canvas for capturing */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Error Message */}
        <AnimatePresence>
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="absolute top-20 left-4 right-4 bg-red-500/90 backdrop-blur text-white p-4 rounded-xl flex items-start gap-3 z-20 shadow-lg"
            >
              <AlertCircle className="w-6 h-6 shrink-0" />
              <p className="text-sm font-medium flex-1">{error}</p>
              <button onClick={() => setError(null)} className="p-1">
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Success / Result View */}
        <AnimatePresence>
          {uploadResult && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="absolute inset-4 top-24 bg-zinc-900/90 backdrop-blur-md rounded-3xl p-6 z-20 flex flex-col shadow-2xl border border-zinc-800 overflow-hidden"
            >
              <div className="flex items-center gap-3 text-green-400 mb-6 shrink-0">
                <CheckCircle2 className="w-8 h-8" />
                <h2 className="text-2xl font-bold text-white">Upload Success</h2>
              </div>
              
              <div className="space-y-4 flex-1 overflow-y-auto pr-2 custom-scrollbar">
                <div className="bg-black/50 p-4 rounded-2xl">
                  <h3 className="text-sm text-zinc-400 mb-1 flex items-center gap-2">
                    <MapPin className="w-4 h-4" /> Location
                  </h3>
                  <p className="font-mono text-sm">
                    {location?.latitude.toFixed(6)}, {location?.longitude.toFixed(6)}
                  </p>
                </div>
                
                <div className="bg-black/50 p-4 rounded-2xl">
                  <h3 className="text-sm text-zinc-400 mb-2">API Response</h3>
                  <pre className="font-mono text-xs text-zinc-300 whitespace-pre-wrap break-words">
                    {JSON.stringify(uploadResult, null, 2)}
                  </pre>
                </div>
              </div>

              <button 
                onClick={reset}
                className="mt-6 w-full py-4 bg-white text-black rounded-2xl font-bold text-lg active:scale-95 transition-transform shrink-0"
              >
                Capture Another
              </button>
            </motion.div>
          )}
        </AnimatePresence>

      </main>

      {/* Controls Footer */}
      <footer className="p-8 pb-12 z-10 bg-gradient-to-t from-black via-black/80 to-transparent flex justify-center items-center absolute bottom-0 w-full">
        {!imagePreview ? (
          <button 
            onClick={captureImage}
            disabled={isLocating}
            className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center active:scale-90 transition-transform disabled:opacity-50"
          >
            <div className="w-16 h-16 bg-white rounded-full" />
          </button>
        ) : !uploadResult ? (
          <div className="flex gap-4 w-full max-w-sm">
            <button 
              onClick={uploadData}
              disabled={isUploading}
              className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 active:scale-95 transition-transform disabled:opacity-50"
            >
              {isUploading ? (
                <RefreshCw className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <Upload className="w-5 h-5" />
                  Upload
                </>
              )}
            </button>
          </div>
        ) : null}
      </footer>
    </div>
  );
}
