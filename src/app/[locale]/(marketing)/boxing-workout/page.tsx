import { gymPage } from '@/components/gym/page-factory';
const route = gymPage('boxing-workout');
export const generateMetadata = route.metadata;
export default route.Page;
