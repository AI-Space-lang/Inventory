import { getNavigationTree } from "@/lib/inventory";
import { Header } from "./Header";

export async function HeaderContainer() {
  const navTree = await getNavigationTree();
  return <Header navTree={navTree} />;
}
