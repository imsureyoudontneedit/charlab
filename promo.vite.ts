import {viteSingleFile} from 'vite-plugin-singlefile'
export default {plugins:[viteSingleFile()],build:{emptyOutDir:false,rollupOptions:{input:'promo.html'}}}
