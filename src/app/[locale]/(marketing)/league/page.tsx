import { gymPage } from '@/components/gym/page-factory';
const route = gymPage('league');
export const generateMetadata = route.metadata;
export default route.Page;
