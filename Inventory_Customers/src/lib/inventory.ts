import { supabase } from "./supabase";

export interface NavTree {
  [department: string]: {
    [subDepartment: string]: string[];
  };
}

export async function getNavigationTree(): Promise<NavTree> {
  const { data, error } = await supabase
    .from("products")
    .select("department, sub_department, category")
    .not("department", "is", null);

  if (error || !data) return {};

  const tree: NavTree = {};
  data.forEach((p) => {
    if (!p.department) return;
    if (!tree[p.department]) tree[p.department] = {};
    
    if (p.sub_department) {
      if (!tree[p.department][p.sub_department]) {
        tree[p.department][p.sub_department] = [];
      }
      
      if (p.category && !tree[p.department][p.sub_department].includes(p.category)) {
        tree[p.department][p.sub_department].push(p.category);
      }
    }
  });

  return tree;
}
