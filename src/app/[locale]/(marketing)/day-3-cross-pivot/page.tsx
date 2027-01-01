import { gymPage } from '@/components/gym/page-factory';
const route = gymPage('day-3-cross-pivot');
export const generateMetadata = route.metadata;
export default route.Page;
