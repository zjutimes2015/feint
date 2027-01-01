import { gymPage } from '@/components/gym/page-factory';
const route = gymPage('virtual-boxing');
export const generateMetadata = route.metadata;
export default route.Page;
