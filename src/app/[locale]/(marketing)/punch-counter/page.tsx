import { gymPage } from '@/components/gym/page-factory';
const route = gymPage('punch-counter');
export const generateMetadata = route.metadata;
export default route.Page;
