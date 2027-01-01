import { gymPage } from '@/components/gym/page-factory';
const route = gymPage('learn');
export const generateMetadata = route.metadata;
export default route.Page;
