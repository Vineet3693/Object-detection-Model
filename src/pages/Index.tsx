import ObjectDetection from "@/components/ObjectDetection";
import { MadeWithDyad } from "@/components/made-with-dyad";

const Index = () => {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4">
      <div className="container mx-auto flex-grow flex items-center justify-center">
        <ObjectDetection />
      </div>
      <MadeWithDyad />
    </div>
  );
};

export default Index;