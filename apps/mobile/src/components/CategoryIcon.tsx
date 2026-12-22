import {
  Baby, Camera, Car, Dumbbell, Gamepad2, House, Laptop, LayoutGrid, Motorbike, PawPrint, Refrigerator, Shirt, Smartphone, Sofa,
  type LucideProps,
} from 'lucide-react-native';

const map = {
  smartphone: Smartphone, laptop: Laptop, motorbike: Motorbike, car: Car, house: House, camera: Camera, sofa: Sofa,
  refrigerator: Refrigerator, shirt: Shirt, baby: Baby, 'paw-print': PawPrint, dumbbell: Dumbbell, 'gamepad-2': Gamepad2,
} as const;

export function CategoryIcon({ name, ...props }: { name: string } & LucideProps) {
  const Icon = map[name as keyof typeof map] ?? LayoutGrid;
  return <Icon {...props} />;
}
