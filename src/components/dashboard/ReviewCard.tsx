import { 
  CheckCircle, 
  Edit, 
  XCircle, 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  Volume2,
  Download,
  Music,
  ExternalLink,
  Check
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import masjidLogo from "@/assets/masjid-logo.jpg";
import { Badge } from "@/components/ui/badge";
import { WaveformVisualizer } from "./WaveformVisualizer";

const softSlateButtonClass = "border-slate-300/80 bg-slate-100 text-slate-700 hover:bg-slate-200/80";
const polishedPrimaryButtonClass =
  "border border-green-600/70 bg-green-600 text-white shadow-sm hover:bg-green-700 hover:shadow-md";

interface ReviewCardProps {
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  bitrate: string;
  duration: string;
  currentTime: string;
}

export const ReviewCard = ({
  title,
  artist,
  album,
  year,
  genre,
  bitrate,
  duration,
  currentTime,
}: ReviewCardProps) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isApproved, setIsApproved] = useState(false);

  return (
    <div className="glass-card">
      {/* Header with title, artist, and status badge */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 rounded-xl bg-primary/10 shrink-0">
            <Music className="h-4 w-4 text-primary" />
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-foreground truncate">{title}</h3>
            <p className="text-sm text-muted-foreground">{artist}</p>
          </div>
        </div>
        <Badge 
          variant="outline" 
          className={`shrink-0 ${isApproved 
            ? "border-success/30 bg-success/10 text-success" 
            : "border-warning/30 bg-warning/10 text-warning"
          }`}
        >
          <Check className="h-3 w-3 mr-1" />
          {isApproved ? "Approved" : "Ready for Review"}
        </Badge>
      </div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Large Artwork */}
        <div className="lg:col-span-1">
          <div className="relative group">
            <img 
              src={masjidLogo} 
              alt="Album artwork" 
              className="w-full aspect-square rounded-2xl object-cover bg-white shadow-lg"
            />
            <button className="absolute inset-0 flex items-center justify-center bg-foreground/50 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity">
              <span className="text-white text-sm font-medium px-4 py-2 rounded-xl bg-white/20 backdrop-blur-sm">
                Change Artwork
              </span>
            </button>
          </div>
          
          {/* Metadata below artwork */}
          <div className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Album</span>
              <span className="text-foreground font-medium text-right truncate ml-2">{album}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Year</span>
              <span className="text-foreground">{year}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Genre</span>
              <span className="text-foreground">{genre}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Bitrate</span>
              <span className="text-success font-medium">{bitrate} ✓</span>
            </div>
            <Button variant="outline" size="sm" className={`w-full mt-3 rounded-xl gap-2 ${softSlateButtonClass}`}>
              <Edit className="h-3.5 w-3.5" />
              Edit Metadata
            </Button>
          </div>
        </div>

        {/* Right Column - Player, Quality, References */}
        <div className="lg:col-span-2 space-y-5">
          {/* Audio Player with Waveform */}
          <div className="p-5 rounded-2xl bg-secondary/30 border border-border/30">
            {/* Waveform */}
            <WaveformVisualizer progress={33} className="mb-4" />
            
            {/* Time display */}
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-3">
              <span>{currentTime}</span>
              <span>{duration}</span>
            </div>
            
            {/* Controls */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Button size="icon" variant="ghost" className="h-9 w-9 rounded-xl hover:bg-white/50">
                  <SkipBack className="h-4 w-4" />
                </Button>
                <Button 
                  size="icon" 
                  className="h-12 w-12 rounded-full bg-primary hover:bg-primary/90 shadow-lg"
                  onClick={() => setIsPlaying(!isPlaying)}
                >
                  {isPlaying ? (
                    <Pause className="h-5 w-5 text-primary-foreground" />
                  ) : (
                    <Play className="h-5 w-5 text-primary-foreground ml-0.5" />
                  )}
                </Button>
                <Button size="icon" variant="ghost" className="h-9 w-9 rounded-xl hover:bg-white/50">
                  <SkipForward className="h-4 w-4" />
                </Button>
              </div>
              
              <div className="flex items-center gap-3">
                <div className="hidden sm:flex items-center gap-2">
                  <Volume2 className="h-4 w-4 text-muted-foreground" />
                  <div className="w-20 h-1.5 bg-muted rounded-full">
                    <div className="h-full w-3/4 bg-primary/50 rounded-full" />
                  </div>
                </div>
                <Button variant="outline" size="sm" className={`rounded-xl gap-2 ${softSlateButtonClass}`}>
                  <Download className="h-4 w-4" />
                  <span className="hidden sm:inline">Download</span>
                </Button>
              </div>
            </div>
          </div>

          {/* Quality Check - Horizontal */}
          <div className="p-4 rounded-2xl bg-secondary/30 border border-border/30">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Quality Check</p>
            <div className="flex flex-wrap gap-3">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-green-600/30 bg-green-600/10 text-green-700 text-sm">
                <CheckCircle className="h-3.5 w-3.5" />
                <span>Audio Quality</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-green-600/30 bg-green-600/10 text-green-700 text-sm">
                <CheckCircle className="h-3.5 w-3.5" />
                <span>Silence Trimmed</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-green-600/30 bg-green-600/10 text-green-700 text-sm">
                <CheckCircle className="h-3.5 w-3.5" />
                <span>Normalized</span>
              </div>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-green-600/30 bg-green-600/10 text-green-700 text-sm">
                <CheckCircle className="h-3.5 w-3.5" />
                <span>Metadata Complete</span>
              </div>
            </div>
          </div>

          {/* Live Source References */}
          <div className="p-4 rounded-2xl bg-secondary/30 border border-border/30">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">Compare with Live Source</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" className={`rounded-xl gap-2 ${softSlateButtonClass}`}>
                <ExternalLink className="h-3.5 w-3.5" />
                Check Mixlr
              </Button>
              <Button variant="outline" size="sm" className={`rounded-xl gap-2 ${softSlateButtonClass}`}>
                <ExternalLink className="h-3.5 w-3.5" />
                Check Live Masjid
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Actions - Full width buttons */}
      <div className="flex flex-col sm:flex-row gap-3 mt-6 pt-5 border-t border-border/50">
        <Button 
          className={`rounded-xl gap-2 flex-1 h-11 text-base font-medium ${polishedPrimaryButtonClass}`}
          onClick={() => setIsApproved(true)}
        >
          <CheckCircle className="h-4 w-4" />
          Approve & Publish
        </Button>
        <Button variant="outline" className={`rounded-xl gap-2 h-11 ${softSlateButtonClass}`}>
          <Edit className="h-4 w-4" />
          Edit & Reprocess
        </Button>
        <Button variant="ghost" className="rounded-xl hover:bg-destructive/10 hover:text-destructive gap-2 h-11">
          <XCircle className="h-4 w-4" />
          Reject
        </Button>
      </div>
    </div>
  );
};
