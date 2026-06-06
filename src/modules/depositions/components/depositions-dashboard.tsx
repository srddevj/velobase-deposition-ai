"use client";

import { useState } from "react";
import { api } from "@/trpc/react";
import type { RouterOutputs } from "@/trpc/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";

type DepositionItem = RouterOutputs["depositions"]["list"]["items"][number];
type SearchResult = RouterOutputs["depositions"]["search"];

export function DepositionsDashboard() {
  const [fileUrl, setFileUrl] = useState("");
  const [caseName, setCaseName] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult | null>(null);

  const utils = api.useUtils();

  const { data: depositions, isLoading } = api.depositions.list.useQuery({});

  const uploadMutation = api.depositions.upload.useMutation({
    onSuccess: () => {
      void utils.depositions.list.invalidate();
      setFileUrl("");
      setCaseName("");
    },
  });

  const searchMutation = api.depositions.search.useMutation({
    onSuccess: (data) => {
      setSearchResults(data);
    },
  });

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileUrl) return;
    uploadMutation.mutate({ fileUrl, caseName });
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery) return;
    searchMutation.mutate({ query: searchQuery });
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
      {/* Upload & List Column */}
      <div className="md:col-span-1 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Upload Deposition</CardTitle>
            <CardDescription>Provide a URL to an OCR&apos;d PDF</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpload} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="caseName">Case Name</Label>
                <Input
                  id="caseName"
                  value={caseName}
                  onChange={(e) => setCaseName(e.target.value)}
                  placeholder="e.g. Smith v. Jones"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="fileUrl">PDF URL</Label>
                <Input
                  id="fileUrl"
                  value={fileUrl}
                  onChange={(e) => setFileUrl(e.target.value)}
                  placeholder="https://example.com/deposition.pdf"
                  required
                />
              </div>
              <Button type="submit" disabled={uploadMutation.isPending}>
                {uploadMutation.isPending ? "Uploading..." : "Upload & Process"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your Depositions</CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading...</p>
            ) : depositions?.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">No depositions uploaded yet.</p>
            ) : (
              <ul className="space-y-2">
                {depositions?.items.map((dep: DepositionItem) => (
                  <li
                    key={dep.id}
                    className="text-sm border p-3 rounded flex justify-between items-center"
                  >
                    <div>
                      <div className="font-medium">{dep.caseName ?? "Unnamed Case"}</div>
                      <div className="text-xs text-muted-foreground truncate max-w-[150px]">
                        {dep.fileUrl}
                      </div>
                    </div>
                    <div className="text-xs px-2 py-1 bg-secondary rounded">{dep.status}</div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Search Column */}
      <div className="md:col-span-2 space-y-6">
        <Card className="h-full flex flex-col">
          <CardHeader>
            <CardTitle>Search Past Testimony</CardTitle>
            <CardDescription>
              Ask questions across all your processed depositions
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
            <form onSubmit={handleSearch} className="flex gap-2 mb-6">
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. Have I ever testified that delayed diagnosis did not affect outcome?"
                className="flex-1"
              />
              <Button type="submit" disabled={searchMutation.isPending}>
                {searchMutation.isPending ? "Searching..." : "Search"}
              </Button>
            </form>

            {searchResults && (
              <div className="space-y-6 flex-1 overflow-auto bg-muted/20 p-6 rounded-lg border">
                <div>
                  <h3 className="font-semibold text-lg mb-2">AI Analysis</h3>
                  <div className="whitespace-pre-wrap text-sm leading-relaxed">
                    {searchResults.answer}
                  </div>
                </div>

                {searchResults.sources && searchResults.sources.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-sm mb-3 text-muted-foreground">
                      Sources Cited
                    </h3>
                    <div className="space-y-3">
                      {searchResults.sources.map((src, i) => (
                        <div
                          key={src.id as string}
                          className="text-xs border-l-2 border-primary/50 pl-3 py-1"
                        >
                          <div className="font-medium mb-1 text-primary">
                            [Source {i + 1}] Case:{" "}
                            {depositions?.items.find(
                              (d: DepositionItem) => d.id === src.depositionId,
                            )?.caseName ?? (src.depositionId as string)}
                            {src.page ? ` (Page ${src.page as string})` : ""}
                          </div>
                          <div className="text-muted-foreground italic line-clamp-3 hover:line-clamp-none cursor-pointer transition-all">
                            &quot;{(src.content as string).trim()}&quot;
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {!searchResults && !searchMutation.isPending && (
              <div className="flex-1 flex items-center justify-center text-muted-foreground text-sm border border-dashed rounded-lg min-h-[200px]">
                Enter a query above to search your testimony history.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
