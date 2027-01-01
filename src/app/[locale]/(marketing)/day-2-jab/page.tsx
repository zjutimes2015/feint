import { gymPage } from '@/components/gym/page-factory';
const route = gymPage('day-2-jab');
export const generateMetadata = route.metadata;
export default route.Page;
