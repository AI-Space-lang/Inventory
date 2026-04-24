import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

const dataFilePath = path.join(process.cwd(), "data", "tags.json");

function getTagsData() {
  try {
    const fileContents = fs.readFileSync(dataFilePath, "utf8");
    return JSON.parse(fileContents);
  } catch (error) {
    console.error("Error reading tags.json:", error);
    return { hierarchy: {}, customTags: [] };
  }
}

function saveTagsData(data: any) {
  try {
    fs.writeFileSync(dataFilePath, JSON.stringify(data, null, 2), "utf8");
    return true;
  } catch (error) {
    console.error("Error writing tags.json:", error);
    return false;
  }
}

export async function GET() {
  const data = getTagsData();
  return NextResponse.json(data);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, department, subDepartment, category, subcategory, tag } = body;
    
    const data = getTagsData();

    if (action === "add_department" && department) {
      if (!data.hierarchy[department]) {
        data.hierarchy[department] = {};
      }
    } 
    else if (action === "add_subdepartment" && department && subDepartment) {
      if (!data.hierarchy[department]) data.hierarchy[department] = {};
      if (!data.hierarchy[department][subDepartment]) {
        data.hierarchy[department][subDepartment] = {};
      }
    }
    else if (action === "add_category" && department && subDepartment && category) {
      if (!data.hierarchy[department]) data.hierarchy[department] = {};
      if (!data.hierarchy[department][subDepartment]) data.hierarchy[department][subDepartment] = {};
      if (!data.hierarchy[department][subDepartment][category]) {
        data.hierarchy[department][subDepartment][category] = [];
      }
    }
    else if (action === "add_subcategory" && department && subDepartment && category && subcategory) {
      if (!data.hierarchy[department]) data.hierarchy[department] = {};
      if (!data.hierarchy[department][subDepartment]) data.hierarchy[department][subDepartment] = {};
      if (!data.hierarchy[department][subDepartment][category]) data.hierarchy[department][subDepartment][category] = [];
      
      if (!data.hierarchy[department][subDepartment][category].includes(subcategory)) {
        data.hierarchy[department][subDepartment][category].push(subcategory);
      }
    }
    else if (action === "add_custom_tag" && tag) {
      if (!data.customTags.includes(tag)) {
        data.customTags.push(tag);
      }
    }

    const saved = saveTagsData(data);
    if (saved) {
      return NextResponse.json({ success: true, data });
    } else {
      return NextResponse.json({ success: false, error: "Failed to save" }, { status: 500 });
    }

  } catch (error) {
    return NextResponse.json({ success: false, error: "Invalid request" }, { status: 400 });
  }
}
