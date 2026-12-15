import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

interface TestNotificationProps {
  enabled: boolean;
  isTesting: boolean;
  onTest: () => void;
}

export function TestNotification({ enabled, isTesting, onTest }: TestNotificationProps) {
  return (
    <div className="flex items-center justify-between">
      <div className="space-y-0.5">
        <Label>Test push</Label>
        <p className="text-muted-foreground text-sm">
          Serverdan ulangan qurilmalarga yuboriladi. Push xizmati qabul qilishi qurilmalarga yetib borishini
          kafolatlamaydi.
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onTest} disabled={!enabled || isTesting}>
        {isTesting ? "Yuborilmoqda..." : "Test yuborish"}
      </Button>
    </div>
  );
}
