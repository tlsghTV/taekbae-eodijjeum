import { ChevronLeft } from './icons.tsx';
import './BackButton.css';

/**
 * Back button at the top of the detail screen (returns to the previous tab).
 * The Toss navigation bar's back button is turned off in apps-in-toss.config.ts.
 * Showing both at once fails the review checklist, so only one is enabled.
 * Offsetting below the navigation bar is done on #root (src/lib/safeTop.ts).
 */
export function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <div className="back-bar" style={{ paddingTop: 8, boxSizing: 'content-box' }}>
      <button type="button" className="back-btn" onClick={onBack} aria-label="뒤로가기">
        <ChevronLeft size={24} />
      </button>
    </div>
  );
}
