import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AudioPreviewDialog } from "../AudioPreviewDialog";
import { ExistingSourcesTab } from "./ExistingSourcesTab";
import { NewSourcesTab } from "./NewSourcesTab";
import { ReviewSourcesTab } from "./ReviewSourcesTab";
import type { SourceMonitorProps } from "./types";
import { useSourceMonitor } from "./use-source-monitor";

export const SourceMonitor = (props: SourceMonitorProps) => {
  const vm = useSourceMonitor(props);

  return (
    <>
      <Tabs value={vm.activeSourceTab} onValueChange={vm.setActiveSourceTab} className="space-y-4">
        <div className="flex justify-center">
          <TabsList className="grid h-auto w-full max-w-xl grid-cols-3 rounded-2xl border border-border/50 bg-background/85 p-1.5 shadow-sm backdrop-blur-md">
            <TabsTrigger
              value="review"
              className="rounded-xl px-6 py-2.5 text-sm font-semibold text-muted-foreground transition-all data-[state=active]:bg-green-700 data-[state=active]:text-white data-[state=active]:shadow-sm"
            >
              Review
            </TabsTrigger>
            <TabsTrigger
              value="new"
              className="rounded-xl px-6 py-2.5 text-sm font-semibold text-muted-foreground transition-all data-[state=active]:bg-green-700 data-[state=active]:text-white data-[state=active]:shadow-sm"
            >
              New
            </TabsTrigger>
            <TabsTrigger
              value="existing"
              className="rounded-xl px-6 py-2.5 text-sm font-semibold text-muted-foreground transition-all data-[state=active]:bg-green-700 data-[state=active]:text-white data-[state=active]:shadow-sm"
            >
              Existing
            </TabsTrigger>
          </TabsList>
        </div>

        <ReviewSourcesTab vm={vm} />
        <NewSourcesTab vm={vm} />
        <ExistingSourcesTab vm={vm} />
      </Tabs>

      {(vm.activeSourceTab === "review" || vm.activeSourceTab === "new") && (
        <AudioPreviewDialog
          open={Boolean(vm.sourcePreviewItem)}
          onOpenChange={(open) => {
            if (!open) {
              vm.setSourcePreviewItem(null);
            }
          }}
          title={vm.sourcePreviewItem?.title ?? "Audio Preview"}
          audioUrl={vm.sourcePreviewItem?.audioUrl}
          source={vm.sourcePreviewItem?.source}
          duration={vm.sourcePreviewItem?.duration}
        />
      )}
    </>
  );
};
