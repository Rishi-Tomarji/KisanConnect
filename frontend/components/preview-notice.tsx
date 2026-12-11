import { Icon } from "@/components/icon";

export function PreviewNotice({ children = "Sample listings shown for visual preview. No live inventory or transactions." }: { children?: string }) {
  return (
    <p className="preview-notice"><Icon name="seed" /><span>{children}</span></p>
  );
}
