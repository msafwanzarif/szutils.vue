import { defineConfig } from 'vite';
import dts from 'vite-plugin-dts';

export default defineConfig({
  build: {
    lib: {
      entry: 'src/index.ts',
      name: 'SzUtilsVue',
      fileName: (format) => `szutils.vue.${format}.js`,
      formats: ['es', 'umd']
    },
    rollupOptions: {
      // Firebase is a peer dependency: the app's own copy is used, so apps it
      // initialises are visible to the library and it isn't bundled twice
      external: ['vue', 'luxon', /^firebase(\/.*)?$/],
      output: {
        globals: {
          vue: 'Vue',
          luxon: 'luxon',
          'firebase/app': 'firebase',
          'firebase/auth': 'firebase',
          'firebase/firestore': 'firebase'
        }
      }
    }
  },
  plugins: [dts()]
});
