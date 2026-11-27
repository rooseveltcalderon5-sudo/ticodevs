import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const projectsQuery = queryOptions({
  queryKey: ["projects"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("projects")
      .select("id, slug, name, description, is_open, sort_order")
      .order("sort_order");
    if (error) throw new Error(error.message);
    return data;
  },
});
