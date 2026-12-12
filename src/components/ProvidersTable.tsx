import React from "react";
import { Provider } from "../providers";

interface Props {
  providers: Provider[];
  selectedProviderId: string | null;
  onSelectProvider: (id: string | null) => void;
}

const formatSize = (maxMB: number): string => {
  return maxMB >= 1024 ? `${(maxMB / 1024).toFixed(1)} GB` : `${maxMB} MB`;
};

export const ProvidersTable = React.memo<Props>(
  ({ providers, selectedProviderId, onSelectProvider }) => {
    return (
      <section>
        <h2 className="section-title">Available servers</h2>
        <div className="table-wrap">
          <table className="providers-table">
            <thead>
              <tr>
                <th>Server</th>
                <th>Max Size</th>
                <th>Retention</th>
                <th>
                  <span className="sr-only">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {providers.map((provider) => {
                const isSelected = selectedProviderId === provider.id;
                return (
                  <tr
                    key={provider.id}
                    className={isSelected ? "selected-row" : ""}
                  >
                    <td>{provider.name}</td>
                    <td>{formatSize(provider.maxMB)}</td>
                    <td>
                      {provider.expire}
                      {provider.imageOnly && (
                        <span className="badge">images only</span>
                      )}
                    </td>
                    <td>
                      <button
                        className={`btn select-host-button ${isSelected ? "active" : ""}`}
                        onClick={() =>
                          onSelectProvider(isSelected ? null : provider.id)
                        }
                        aria-pressed={isSelected}
                      >
                        {isSelected ? "Selected" : "Select"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    );
  },
);
