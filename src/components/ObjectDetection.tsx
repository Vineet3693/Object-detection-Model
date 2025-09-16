"use client";

import React, { useRef, useEffect, useState } from "react";
import * as cocoSsd from "@tensorflow-models/coco-ssd";
import * as tf from "@tensorflow/tfjs";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { showError } from "@/utils/toast";
import { Loader2 } from "lucide-react";

const ObjectDetection = () => {
  const [model, setModel] = useState<cocoSsd.ObjectDetection | null>(null);
  const [isWebcamActive, setIsWebcamActive] = useState(false);
  const [predictions, setPredictions] = useState<cocoSsd.DetectedObject[]>([]);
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

  const predictObjects = async () => {
    if (
      !model ||
      !videoRef.current ||
      !canvasRef.current ||
      videoRef.current.readyState !== 4
    ) {
      animationFrameId.current = requestAnimationFrame(predictObjects);
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const detectedObjects = await model.detect(video);
    setPredictions(detectedObjects);

    ctx.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);

    detectedObjects.forEach((prediction) => {
      const [x, y, width, height] = prediction.bbox;
      const text = `${prediction.class} - ${Math.round(
        prediction.score * 100,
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

    animationFrameId.current = requestAnimationFrame(predictObjects);
  };

  const startWebcam = async () => {
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.addEventListener("loadeddata", () => {
            setIsWebcamActive(true);
            animationFrameId.current = requestAnimationFrame(predictObjects);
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
      animationFrameId.current = null;
    }
    setIsWebcamActive(false);
    setPredictions([]);
  };

  useEffect(() => {
    return () => {
      stopWebcam();
    };
  }, []);

  return (
    <Card className="w-full max-w-3xl mx-auto">
      <CardHeader>
        <CardTitle className="text-center">Real-Time Object Detection</CardTitle>
        {isWebcamActive && (
          <CardDescription className="text-center">
            {predictions.length} object(s) detected
          </CardDescription>
        )}
      </CardHeader>
      <CardContent>
        <div className="relative aspect-video bg-muted rounded-md flex items-center justify-center overflow-hidden">
          <video ref={videoRef} autoPlay playsInline muted className="hidden" />
          <canvas
            ref={canvasRef}
            className={`w-full h-full object-contain ${
              !isWebcamActive ? "hidden" : ""
            }`}
          />
          {!isWebcamActive && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-background/80 text-foreground rounded-md">
              {!model ? (
                <div className="flex items-center space-x-2">
                  <Loader2 className="h-6 w-6 animate-spin" />
                  <p>Loading Model...</p>
                </div>
              ) : (
                <p className="text-muted-foreground">Webcam is off</p>
              )}
            </div>
          )}
        </div>
        <div className="mt-4 flex justify-center">
          {model && !isWebcamActive ? (
            <Button onClick={startWebcam}>Start Webcam</Button>
          ) : (
            <Button onClick={stopWebcam} variant="destructive">
              Stop Webcam
            </Button>
          )}
        </div>
        {isWebcamActive && predictions.length > 0 && (
          <div className="mt-4">
            <h3 className="text-lg font-semibold text-center mb-2">
              Detected Objects
            </h3>
            <div className="flex flex-wrap justify-center gap-2">
              {predictions.map((p, i) => (
                <Badge key={`${p.class}-${i}`} variant="secondary">
                  {p.class} ({(p.score * 100).toFixed(1)}%)
                </Badge>
              ))}
            </div>
          </div>
        )}
        <p className="text-center text-sm text-muted-foreground mt-4">
          {model
            ? "Click 'Start Webcam' to begin."
            : "Please wait for the model to load."}
        </p>
      </CardContent>
    </Card>
  );
};

export default ObjectDetection;