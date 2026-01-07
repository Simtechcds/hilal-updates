import { 
  CheckCircle, 
  Edit, 
  XCircle, 
  Play, 
  Pause, 
  SkipBack, 
  SkipForward, 
  Volume2,
  Image as ImageIcon,
  Check
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import masjidLogo from "@/assets/masjid-logo.jpg";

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
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-medium text-foreground truncate">{title}</h3>
        {isApproved && (
          <span className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full bg-success/10 text-success border border-success/30">
            <Check className="h-3.5 w-3.5" />
            Approved
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Artwork & Metadata */}
        <div className="flex gap-4">
          <div className="relative group shrink-0">
            <img 
              src={masjidLogo} 
              alt="Album artwork" 
              className="w-24 h-24 rounded-xl object-cover bg-white shadow-soft"
            />
            <button className="absolute inset-0 flex items-center justify-center bg-foreground/50 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity">
              <ImageIcon className="h-5 w-5 text-white" />
            </button>
          </div>
          
          <div className="space-y-1.5 text-sm min-w-0">
            <div className="flex gap-2">
              <span className="text-muted-foreground shrink-0 w-14">Title:</span>
              <span className="text-foreground font-medium truncate">{title}</span>
            </div>
            <div className="flex gap-2">
              <span className="text-muted-foreground shrink-0 w-14">Artist:</span>
              <span className="text-foreground truncate">{artist}</span>
            </div>
            <div className="flex gap-2">
              <span className="text-muted-foreground shrink-0 w-14">Album:</span>
              <span className="text-foreground truncate">{album}</span>
            </div>
            <div className="flex gap-2">
              <span className="text-muted-foreground shrink-0 w-14">Year:</span>
              <span className="text-foreground">{year}</span>
            </div>
            <div className="flex gap-2">
              <span className="text-muted-foreground shrink-0 w-14">Genre:</span>
              <span className="text-foreground">{genre}</span>
            </div>
            <div className="flex gap-2">
              <span className="text-muted-foreground shrink-0 w-14">Bitrate:</span>
              <span className="text-success font-medium">{bitrate} ✓</span>
            </div>
          </div>
        </div>

        {/* Audio Player & Quality Check */}
        <div className="space-y-4">
          {/* Audio Player */}
          <div className="p-4 rounded-xl bg-secondary/50">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-xs text-muted-foreground">{currentTime}</span>
              <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                <div className="h-full w-1/3 bg-primary rounded-full" />
              </div>
              <span className="text-xs text-muted-foreground">{duration}</span>
            </div>
            
            <div className="flex items-center justify-center gap-3">
              <Button size="icon" variant="ghost" className="h-8 w-8 rounded-lg hover:bg-white/50">
                <SkipBack className="h-4 w-4" />
              </Button>
              <Button 
                size="icon" 
                className="h-10 w-10 rounded-full bg-primary hover:bg-primary/90"
                onClick={() => setIsPlaying(!isPlaying)}
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 text-primary-foreground" />
                ) : (
                  <Play className="h-4 w-4 text-primary-foreground ml-0.5" />
                )}
              </Button>
              <Button size="icon" variant="ghost" className="h-8 w-8 rounded-lg hover:bg-white/50">
                <SkipForward className="h-4 w-4" />
              </Button>
              <div className="flex items-center gap-1.5 ml-2">
                <Volume2 className="h-4 w-4 text-muted-foreground" />
                <div className="w-16 h-1.5 bg-muted rounded-full">
                  <div className="h-full w-3/4 bg-primary/50 rounded-full" />
                </div>
              </div>
            </div>
          </div>

          {/* Quality Check */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Quality Check</p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-success" />
                <span className="text-foreground">Audio Quality: Good</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-success" />
                <span className="text-foreground">Silence Trimmed</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-success" />
                <span className="text-foreground">Volume Normalized</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-success" />
                <span className="text-foreground">Metadata Complete</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2 mt-5 pt-5 border-t border-border">
        <Button 
          className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground gap-2"
          onClick={() => setIsApproved(true)}
        >
          <CheckCircle className="h-4 w-4" />
          Approve & Publish
        </Button>
        <Button variant="outline" className="rounded-xl border-border hover:bg-secondary gap-2">
          <Edit className="h-4 w-4" />
          Edit & Reprocess
        </Button>
        <Button variant="ghost" className="rounded-xl hover:bg-destructive/10 hover:text-destructive gap-2">
          <XCircle className="h-4 w-4" />
          Reject
        </Button>
      </div>
    </div>
  );
};
