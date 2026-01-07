import { RefreshCw, Pause, FileText, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useState } from "react";

export const AutomationControls = () => {
  const [autoProcess, setAutoProcess] = useState(true);
  const [autoApprove, setAutoApprove] = useState(false);
  
  return (
    <div className="glass-card">
      <div className="flex items-center gap-2 mb-4">
        <div className="p-2 rounded-xl bg-primary/10">
          <Power className="h-4 w-4 text-primary" />
        </div>
        <h2 className="font-semibold text-foreground">Automation Controls</h2>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
        <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/50">
          <div>
            <p className="text-sm font-medium text-foreground">Auto-Process Mode</p>
            <p className="text-xs text-muted-foreground">Process new audio automatically</p>
          </div>
          <Switch 
            checked={autoProcess} 
            onCheckedChange={setAutoProcess}
            className="data-[state=checked]:bg-primary"
          />
        </div>
        
        <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/50">
          <div>
            <p className="text-sm font-medium text-foreground">Auto-Approve</p>
            <p className="text-xs text-muted-foreground">Skip manual review step</p>
          </div>
          <Switch 
            checked={autoApprove} 
            onCheckedChange={setAutoApprove}
            className="data-[state=checked]:bg-primary"
          />
        </div>
      </div>
      
      <div className="flex flex-wrap gap-2">
        <Button className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground gap-2">
          <RefreshCw className="h-4 w-4" />
          Scan Now
        </Button>
        <Button variant="outline" className="rounded-xl border-border hover:bg-secondary gap-2">
          <Pause className="h-4 w-4" />
          Pause Pipeline
        </Button>
        <Button variant="ghost" className="rounded-xl hover:bg-secondary gap-2">
          <FileText className="h-4 w-4" />
          View Logs
        </Button>
      </div>
    </div>
  );
};
