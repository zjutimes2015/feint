import { gymPage } from '@/components/gym/page-factory';
const route = gymPage('day-5-defense-slips');
export const generateMetadata = route.metadata;
export default route.Page;
