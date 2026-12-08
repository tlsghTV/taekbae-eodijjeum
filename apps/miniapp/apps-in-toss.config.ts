import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  // Replace with the appName you registered in the Apps in Toss console.
  appName: 'your-app-name',
  // Clipboard access: read (paste a tracking number or SMS) and write (copy a tracking number)
  permissions: [
    { name: 'clipboard', access: 'read' },
    { name: 'clipboard', access: 'write' },
  ],
  // Back navigation is handled by the in-screen button (src/components/BackButton.tsx).
  // The Toss navigation bar's back button is turned off so there are not two back buttons.
  // Closing the mini-app uses the bar's close (X) button; the Android hardware back key is handled in App.tsx (backEvent).
  navigationBar: {
    withBackButton: false,
  },
  webBundleDir: 'dist',
});
