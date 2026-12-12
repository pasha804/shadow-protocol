import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const EXTERNAL_IMPORT_MAP: Record<string, string> = {
  react: 'https://esm.sh/react@19.0.0',
  'react/jsx-runtime': 'https://esm.sh/react@19.0.0/jsx-runtime',
  'react-dom': 'https://esm.sh/react-dom@19.0.0?deps=react@19.0.0',
  'react-dom/client': 'https://esm.sh/react-dom@19.0.0/client?deps=react@19.0.0',
  'motion/react': 'https://esm.sh/motion@12.4.7/react?deps=react@19.0.0,react-dom@19.0.0',
  animejs: 'https://esm.sh/animejs@3.2.2',
  'lucide-react': 'https://esm.sh/lucide-react@0.475.0?deps=react@19.0.0',
  '@supabase/supabase-js': 'https://esm.sh/@supabase/supabase-js@2.49.1',
  phaser: 'https://esm.sh/phaser@3.87.0'
};

function cdnImportMapPlugin(): Plugin {
  return {
    name: 'cdn-import-map',
    apply: 'build',
    transformIndexHtml(html) {
      const tag = `<script type="importmap">${JSON.stringify({ imports: EXTERNAL_IMPORT_MAP })}</script>`;
      return html.replace('</head>', `    ${tag}\n  </head>`);
    }
  };
}

export default defineConfig({
  plugins: [react(), cdnImportMapPlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      external: Object.keys(EXTERNAL_IMPORT_MAP),
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (norm.includes('/src/engine/')) return 'engine';
          if (norm.includes('/src/game/')) return 'scene';
          if (norm.includes('/src/network/') || norm.includes('/src/audio/')) return 'services';
          if (norm.includes('/src/ui/components/LobbyScreen') || norm.includes('/src/ui/components/AgentAvatar') || norm.includes('/src/ui/components/BrandCrest')) return 'lobby';
          if (norm.includes('/src/ui/components/GameHUD')) return 'hud';
          if (norm.includes('/src/ui/components/MeetingModal') || norm.includes('/src/ui/components/TaskModal')) return 'modals-a';
          if (norm.includes('/src/ui/components/')) return 'modals-b';
        }
      }
    }
  }
});
