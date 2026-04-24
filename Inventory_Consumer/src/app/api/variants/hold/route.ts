import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";

export async function POST(request: Request) {
  try {
    const { variantId, holdCount } = await request.json();

    if (!variantId || holdCount === undefined || holdCount === null) {
      return NextResponse.json(
        { success: false, error: "variantId and holdCount are required" },
        { status: 400 }
      );
    }

    if (holdCount < 0) {
      return NextResponse.json(
        { success: false, error: "holdCount cannot be negative" },
        { status: 400 }
      );
    }

    // Fetch current variant to validate
    const { data: variant, error: fetchError } = await supabase
      .from("variants")
      .select("id, pieces, hold")
      .eq("id", variantId)
      .single();

    if (fetchError || !variant) {
      return NextResponse.json(
        { success: false, error: "Variant not found" },
        { status: 404 }
      );
    }

    if (holdCount > variant.pieces) {
      return NextResponse.json(
        {
          success: false,
          error: `Hold count (${holdCount}) cannot exceed available pieces (${variant.pieces})`,
        },
        { status: 400 }
      );
    }

    // Update the hold column
    const { data: updated, error: updateError } = await supabase
      .from("variants")
      .update({ hold: holdCount })
      .eq("id", variantId)
      .select()
      .single();

    if (updateError) {
      return NextResponse.json(
        { success: false, error: updateError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: "Invalid request body" },
      { status: 400 }
    );
  }
}
