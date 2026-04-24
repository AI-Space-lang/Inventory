"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

interface MultiCreatableComboboxProps {
  options: string[];
  values: string[];
  onChange: (values: string[]) => void;
  onCreate: (value: string) => void;
  placeholder?: string;
  emptyText?: string;
  disabled?: boolean;
  className?: string;
}

export function MultiCreatableCombobox({
  options,
  values,
  onChange,
  onCreate,
  placeholder = "Select options...",
  emptyText = "No option found.",
  disabled = false,
  className,
}: MultiCreatableComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const [inputValue, setInputValue] = React.useState("");

  const handleSelect = (currentValue: string) => {
    if (values.includes(currentValue)) {
      onChange(values.filter((v) => v !== currentValue));
    } else {
      onChange([...values, currentValue]);
    }
  };

  const handleCreate = () => {
    if (inputValue.trim() !== "" && !values.includes(inputValue.trim())) {
      onCreate(inputValue.trim());
      onChange([...values, inputValue.trim()]);
      setInputValue("");
    }
  };

  const handleRemove = (valueToRemove: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(values.filter((v) => v !== valueToRemove));
  };

  const isExactMatch = options.some(
    (opt) => opt.toLowerCase() === inputValue.toLowerCase()
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger 
        className={cn(
          buttonVariants({ variant: "outline" }), 
          "w-full justify-between bg-zinc-950 border-zinc-800 hover:bg-zinc-900 h-auto min-h-10 py-2",
          className
        )}
        role="combobox"
        aria-expanded={open}
        disabled={disabled}
      >
        <div className="flex flex-wrap gap-1 items-center max-w-[90%]">
          {values.length === 0 && (
            <span className="text-zinc-500">{placeholder}</span>
          )}
          {values.map((val) => (
            <Badge key={val} variant="secondary" className="bg-zinc-800 text-zinc-100 mr-1 mb-1">
              {val}
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => handleRemove(val, e)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') handleRemove(val, e as any); }}
                className="ml-1 rounded-full outline-none hover:bg-zinc-700 p-0.5 cursor-pointer inline-flex items-center"
              >
                <X className="h-3 w-3" />
              </span>
            </Badge>
          ))}
        </div>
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
                      values.includes(option) ? "opacity-100" : "opacity-0"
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
