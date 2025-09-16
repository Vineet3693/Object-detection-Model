"use client";

import React, { useRef, useEffect, useState } from "react";
import * as cocoSsd from "@tensorflow-models/coco-ssd";
import * as tf from "@tensorflow/tfjs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { showError } from "@/utils/toast";

const ObjectDetection = () => {
  const [model, setModel] = useState<cocoSsd.ObjectDetection | null>(null);
  const [isWebcamActive, setIsWebcamActive] = useState(false);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationFrameId = useRef<number | null>(null);

  // Load the model
  useEffect(() => {
    const loadModel = async () => {
      try {
        await tf.ready();
        const loadedModel = await cocoSsd.load();
        setModel(loadedModel);
        console.log("Model loaded successfully.");
      } catch (error) {
        console.error("Failed to load model:", error);
        showError("Failed to load object detection model.");
      }
    };
    loadModel();
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopWebcam();
    };
  }, []);

  // Draw predictions on canvas
  const drawPredictions = (
    ctx: CanvasRenderingContext2D,
    predictions: cocoSsd.DetectedObject[]
  ) => {
    predictions.forEach((prediction) => {
      const [x, y, width, height] = prediction.bbox;
      const text = `${prediction.class} - ${Math.round(
        prediction.score * 100
      )}%`;

      ctx.strokeStyle = "#00FFFF";
      ctx.lineWidth = 2;
      ctx.fillStyle = "#00FFFF";
      ctx.font = "16px Arial";

      ctx.beginPath();
      ctx.rect(x, y, width, height);
      ctx.stroke();

      ctx.fillRect(x, y, ctx.measureText(text).width + 8, 20);

      ctx.fillStyle = "#000000";
      ctx.fillText(text, x + 4, y + 16);
    });
  };

  // Webcam prediction loop
  const predictObjects = async () => {
    if (
      !model ||
      !videoRef.current ||
      !canvasRef.current ||
      videoRef.current.readyState !== 4
    ) {
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
    const predictions = await model.detect(video);
    drawPredictions(ctx, predictions);

    animationFrameId.current = requestAnimationFrame(predictObjects);
  };

  const startWebcam = async () => {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.addEventListener("loadeddata", () => {
            setIsWebcamActive(true);
            setImageSrc(null);
            predictObjects();
          });
        }
      } catch (error) {
        console.error("Error accessing webcam:", error);
        showError("Could not access webcam. Please check permissions.");
      }
    }
  };

  const stopWebcam = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    if (animationFrameId.current) {
      cancelAnimationFrame(animationFrameId.current);
    }
    setIsWebcamActive(false);
  };

  // Image upload handling
  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      stopWebcam();
      const reader = new FileReader();
      reader.onload = (e) => {
        setImageSrc(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Detect objects in uploaded image
  useEffect(() => {
    if (!imageSrc || !model || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const img = new Image();
    img.src = imageSrc;
    img.onload = async () => {
      canvas.width = img.width;
      canvas.height = img.height;
      ctx.drawImage(img, 0, 0);
      const predictions = await model.detect(img);
      drawPredictions(ctx, predictions);
    };
  }, [imageSrc, model]);

  const handleTabChange = (value: string) => {
    if (value === "webcam") {
      setImageSrc(null);
      clearCanvas();
    } else {
      stopWebcam();
      clearCanvas();
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  };

  return (
    <Card className="w-full max-w-3xl mx-auto">
      <CardHeader>
        <CardTitle className="text-center">Object Detection</CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="webcam" onValueChange={handleTabChange}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="webcam">Live Webcam</TabsTrigger>
            <TabsTrigger value="upload">Upload Image</TabsTrigger>
          </TabsList>
          <TabsContent value="webcam" className="text-center mt-4">
            {model && !isWebcamActive ? (
              <Button onClick={startWebcam}>Start Webcam</Button>
            ) : (
              <Button onClick={stopWebcam} variant="destructive">
                Stop Webcam
              </Button>
            )}
            <p className="text-sm text-muted-foreground mt-2">
              You will need to grant permission to access your webcam.
            </p>
          </TabsContent>
          <TabsContent value="upload" className="mt-4">
            <Input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              disabled={!model}
            />
            <p className="text-sm text-muted-foreground mt-2 text-center">
              Select an image file to detect objects.
            </p>
          </TabsContent>
        </Tabs>

        <div className="relative aspect-video bg-muted rounded-md mt-4 flex items-center justify-center">
          <video ref={videoRef} autoPlay playsInline muted className="hidden" />
          <canvas ref={canvasRef} className="w-full h-full object-contain rounded-md" />
          {!model && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/80 text-foreground rounded-md">
              <p>Loading Model... Please wait.</p>
            </div>
          )}
          {!isWebcamActive && !imageSrc && model && (
             <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                <p>Start webcam or upload an image to begin.</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default ObjectDetection;