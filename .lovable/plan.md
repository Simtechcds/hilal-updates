

## Fix Action Buttons Container to Match Glass Theme

### Problem
The action buttons container at the bottom of the ReviewCard (Reject, Download, Approve/Publishing Disabled) has a white/opaque background that doesn't match the site's frosted glass aesthetic.

### Change

**File: `src/components/dashboard/ReviewCard.tsx` (line 355)**

Replace the current container styling:
```
bg-gradient-to-br from-violet-500/5 via-background/45 to-blue-500/5
```

With a frosted glass style matching the site's design system:
```
bg-white/55 backdrop-blur-2xl border-2 border-green-900/40
```

This applies the same `glass` styling used throughout the dashboard (as defined in the project's glass border convention), giving the button block a frosted translucent look instead of the current opaque white appearance.

