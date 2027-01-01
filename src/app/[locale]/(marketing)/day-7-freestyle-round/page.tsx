import { gymPage } from '@/components/gym/page-factory';
const route = gymPage('day-7-freestyle-round');
export const generateMetadata = route.metadata;
export default route.Page;
