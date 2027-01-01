import { gymPage } from '@/components/gym/page-factory';
const route = gymPage('day-1-stance-guard');
export const generateMetadata = route.metadata;
export default route.Page;
