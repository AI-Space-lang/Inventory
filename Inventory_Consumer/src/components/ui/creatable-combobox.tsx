"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

interface CreatableComboboxProps {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  onCreate: (value: string) => void;
  placeholder?: string;
  emptyText?: string;
  disabled?: boolean;
  className?: string;
}

export function CreatableCombobox({
  options,
  value,
  onChange,
  onCreate,
  placeholder = "Select option...",
  emptyText = "No option found.",
  disabled = false,
  className,
}: CreatableComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const [inputValue, setInputValue] = React.useState("");

  const handleSelect = (currentValue: string) => {
    onChange(currentValue === value ? "" : currentValue);
    setOpen(false);
    setInputValue("");
  };

  const handleCreate = () => {
    if (inputValue.trim() !== "") {
      onCreate(inputValue.trim());
      onChange(inputValue.trim());
      setOpen(false);
      setInputValue("");
    }
  };

  // Check if current input matches any existing option exactly (case-insensitive)
  const isExactMatch = options.some(
    (opt) => opt.toLowerCase() === inputValue.toLowerCase()
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger 
        className={cn(
          buttonVariants({ variant: "outline" }), 
          "w-full justify-between bg-zinc-950 border-zinc-800 hover:bg-zinc-900",
          className
        )}
        role="combobox"
        aria-expanded={open}
        disabled={disabled}
      >
        {value || <span className="text-zinc-500">{placeholder}</span>}
        <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
      </PopoverTrigger>
      <PopoverContent className="w-full p-0 bg-zinc-950 border-zinc-800" align="start">
        <Command>
          <CommandInput 
            placeholder={`Search or create...`} 
            value={inputValue}
            onValueChange={setInputValue}
          />
          <CommandList>
            <CommandEmpty className="py-2 text-sm text-center text-zinc-500">
              {inputValue && !isExactMatch ? (
                <Button 
                  variant="ghost" 
                  className="w-full justify-start text-indigo-400 hover:text-indigo-300 hover:bg-zinc-900"
                  onClick={handleCreate}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Create "{inputValue}"
                </Button>
              ) : (
                emptyText
              )}
            </CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option}
                  value={option}
                  onSelect={handleSelect}
                  className="cursor-pointer"
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      value === option ? "opacity-100" : "opacity-0"
                    )}
                  />
                  {option}
                </CommandItem>
              ))}
            </CommandGroup>
            {inputValue && !isExactMatch && options.length > 0 && (
              <CommandGroup>
                <CommandItem
                  value={inputValue}
                  onSelect={handleCreate}
                  className="cursor-pointer text-indigo-400 font-medium"
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Create "{inputValue}"
                </CommandItem>
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
