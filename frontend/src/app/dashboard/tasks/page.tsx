"use client";

import { useState } from "react";
import useSWR from "swr";
import api from "@/lib/api";
import fetcher from "@/lib/fetcher";
import { 
  format, addMonths, subMonths, startOfMonth, endOfMonth, 
  eachDayOfInterval, isSameMonth, isSameDay, isToday, startOfWeek, endOfWeek 
} from "date-fns";
import { ChevronLeft, ChevronRight, Check, Plus, Trash2, Calendar as CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Task = {
  id: number;
  title: string;
  description: string | null;
  due_date: string | null;
  is_completed: boolean;
};

export default function TasksPage() {
  const { data: tasks, mutate, isLoading } = useSWR<Task[]>("/tasks", fetcher);
  const [currentDate, setCurrentDate] = useState(new Date());
  
  // Dialog State
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const handleToggle = async (task: Task) => {
    mutate(tasks?.map(t => t.id === task.id ? { ...t, is_completed: !t.is_completed } : t), false);
    await api.put(`/tasks/${task.id}`, { is_completed: !task.is_completed });
    mutate();
  };

  const handleDelete = async (id: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    mutate(tasks?.filter(t => t.id !== id), false);
    await api.delete(`/tasks/${id}`);
    mutate();
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    
    setIsAdding(true);
    const payload = { 
      title: newTaskTitle.trim(),
      due_date: selectedDate ? selectedDate.toISOString() : null
    };
    
    try {
      await api.post("/tasks", payload);
      setNewTaskTitle("");
      setIsDialogOpen(false);
      mutate();
    } catch (error) {
      console.error("Failed to add task", error);
    } finally {
      setIsAdding(false);
    }
  };

  const openAddDialog = (date: Date | null) => {
    setSelectedDate(date);
    setNewTaskTitle("");
    setIsDialogOpen(true);
  };

  // Calendar Logic
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const dateFormat = "MMMM yyyy";
  const daysInMonth = eachDayOfInterval({ start: startDate, end: endDate });

  const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  if (isLoading) return <div className="p-8">Loading tasks...</div>;

  const unscheduledTasks = tasks?.filter(t => !t.due_date && !t.is_completed) || [];
  const completedUnscheduled = tasks?.filter(t => !t.due_date && t.is_completed) || [];

  return (
    <div className="flex flex-col h-full md:h-[calc(100vh-4rem)] space-y-4 md:space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between px-2 gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Calendar</h1>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-4">
          <Button variant="outline" onClick={() => openAddDialog(null)} className="w-full sm:w-auto">
            <Plus className="w-4 h-4 mr-2" /> Unscheduled Task
          </Button>
          <div className="flex items-center justify-between bg-card border rounded-md">
            <Button variant="ghost" size="icon" onClick={() => setCurrentDate(subMonths(currentDate, 1))}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <div className="flex-1 text-center font-medium px-4">
              {format(currentDate, dateFormat)}
            </div>
            <Button variant="ghost" size="icon" onClick={() => setCurrentDate(addMonths(currentDate, 1))}>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 flex-1 min-h-0">
        
        {/* Calendar Grid (3/4 width on desktop) */}
        <div className="md:col-span-3 flex flex-col h-[600px] md:h-full bg-card border rounded-xl overflow-x-auto shadow-sm">
          <div className="min-w-[700px] flex flex-col h-full">
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 border-b bg-muted/30">
              {weekDays.map(day => (
                <div key={day} className="py-2 md:py-3 text-center text-xs md:text-sm font-medium text-muted-foreground">
                  {day}
                </div>
              ))}
            </div>
          
          {/* Days Grid */}
          <div className="grid grid-cols-7 flex-1 auto-rows-fr">
            {daysInMonth.map((day, idx) => {
              const isCurrentMonth = isSameMonth(day, monthStart);
              const isTodayDate = isToday(day);
              
              // Find tasks for this day
              const dayTasks = tasks?.filter(t => t.due_date && isSameDay(new Date(t.due_date), day)) || [];
              const pendingDayTasks = dayTasks.filter(t => !t.is_completed);
              const completedDayTasks = dayTasks.filter(t => t.is_completed);

              return (
                <div 
                  key={day.toString()} 
                  onClick={() => openAddDialog(day)}
                  className={`
                    border-r border-b p-2 flex flex-col gap-1 overflow-hidden transition-colors cursor-pointer group
                    ${!isCurrentMonth ? 'bg-muted/10 text-muted-foreground' : 'bg-background hover:bg-muted/30'}
                    ${idx % 7 === 6 ? 'border-r-0' : ''}
                  `}
                >
                  <div className="flex justify-between items-start">
                    <span className={`text-sm font-medium w-7 h-7 flex items-center justify-center rounded-full
                      ${isTodayDate ? 'bg-primary text-primary-foreground' : ''}
                    `}>
                      {format(day, "d")}
                    </span>
                    <Button variant="ghost" size="icon" className="w-6 h-6 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Plus className="w-3 h-3 text-muted-foreground" />
                    </Button>
                  </div>
                  
                  {/* Task Pills */}
                  <div className="flex-1 overflow-y-auto space-y-1 no-scrollbar pr-1">
                    {pendingDayTasks.map(t => (
                      <div 
                        key={t.id} 
                        onClick={(e) => { e.stopPropagation(); handleToggle(t); }}
                        className="text-xs px-2 py-1 bg-blue-500/10 text-blue-500 border border-blue-500/20 rounded hover:bg-blue-500/20 transition-colors flex items-center gap-1.5 group/pill relative cursor-pointer"
                      >
                        <div className="w-2 h-2 rounded-full border border-blue-500 flex-shrink-0"></div>
                        <span className="truncate flex-1">{t.title}</span>
                        <div 
                          className="opacity-0 group-hover/pill:opacity-100 transition-opacity p-0.5 hover:bg-blue-500/20 rounded cursor-pointer"
                          onClick={(e) => handleDelete(t.id, e)}
                        >
                          <Trash2 className="w-3 h-3 text-blue-500/70 hover:text-blue-500" />
                        </div>
                      </div>
                    ))}
                    {completedDayTasks.map(t => (
                      <div 
                        key={t.id} 
                        onClick={(e) => { e.stopPropagation(); handleToggle(t); }}
                        className="text-xs px-2 py-1 bg-muted text-muted-foreground line-through rounded hover:bg-muted/80 transition-colors flex items-center gap-1.5 group/pill relative cursor-pointer"
                      >
                        <Check className="w-2 h-2 flex-shrink-0" />
                        <span className="truncate flex-1">{t.title}</span>
                        <div 
                          className="opacity-0 group-hover/pill:opacity-100 transition-opacity p-0.5 hover:bg-muted-foreground/20 rounded cursor-pointer"
                          onClick={(e) => handleDelete(t.id, e)}
                        >
                          <Trash2 className="w-3 h-3" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          </div>
        </div>

        {/* Sidebar for Unscheduled Tasks */}
        <div className="flex flex-col h-full bg-card border rounded-xl overflow-hidden shadow-sm">
          <div className="p-4 border-b bg-muted/30">
            <h2 className="font-semibold flex items-center gap-2">
              <CalendarIcon className="w-4 h-4" /> Unscheduled
            </h2>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            
            {unscheduledTasks.length === 0 && completedUnscheduled.length === 0 && (
              <div className="text-center py-8 text-sm text-muted-foreground">
                No unscheduled tasks.
              </div>
            )}

            {unscheduledTasks.length > 0 && (
              <div className="space-y-2">
                {unscheduledTasks.map(t => (
                  <div key={t.id} className="flex items-start gap-2 p-3 bg-background border rounded-lg group">
                    <Checkbox checked={t.is_completed} onCheckedChange={() => handleToggle(t)} className="mt-0.5" />
                    <span className="text-sm flex-1">{t.title}</span>
                    <Button variant="ghost" size="icon" className="w-6 h-6 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive" onClick={(e) => handleDelete(t.id, e)}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}

            {completedUnscheduled.length > 0 && (
              <div className="space-y-2 pt-4 border-t">
                <h3 className="text-xs font-semibold text-muted-foreground mb-2 uppercase tracking-wider">Completed</h3>
                {completedUnscheduled.map(t => (
                  <div key={t.id} className="flex items-start gap-2 p-2 opacity-60 group">
                    <Checkbox checked={t.is_completed} onCheckedChange={() => handleToggle(t)} className="mt-0.5" />
                    <span className="text-sm flex-1 line-through">{t.title}</span>
                    <Button variant="ghost" size="icon" className="w-6 h-6 opacity-0 group-hover:opacity-100 text-destructive" onClick={(e) => handleDelete(t.id, e)}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
            
          </div>
        </div>

      </div>

      {/* Add Task Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>
              {selectedDate ? `Add Task for ${format(selectedDate, "MMM d, yyyy")}` : "Add Unscheduled Task"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAdd} className="space-y-4 pt-4">
            <Input 
              placeholder="What needs to be done?" 
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              autoFocus
              disabled={isAdding}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!newTaskTitle.trim() || isAdding}>
                Add Task
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
