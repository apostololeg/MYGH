import React, { useState, useEffect } from 'react';
import { fetchRepos, fetchWorkflows, Repo, Workflow } from '../../services/github';
import { useSubscriptions } from '../../stores/subscriptions';

export default function RepoList() {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRepo, setSelectedRepo] = useState<Repo | null>(null);
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const { subscribe, subscriptions } = useSubscriptions();

  useEffect(() => {
    loadRepos();
  }, []);

  useEffect(() => {
    if (selectedRepo) {
      loadWorkflows(selectedRepo);
    }
  }, [selectedRepo]);

  async function loadRepos() {
    try {
      const data = await fetchRepos();
      setRepos(data);
    } catch (error) {
      console.error('Failed to load repos:', error);
    } finally {
      setLoading(false);
    }
  }

  async function loadWorkflows(repo: Repo) {
    try {
      const data = await fetchWorkflows(repo.owner.login, repo.name);
      setWorkflows(data);
    } catch (error) {
      console.error('Failed to load workflows:', error);
    }
  }

  function isSubscribed(owner: string, repo: string, workflowId?: number): boolean {
    const id = `${owner}/${repo}${workflowId ? `/${workflowId}` : ''}`;
    return subscriptions.some((sub) => sub.id === id);
  }

  async function handleSubscribe(owner: string, repo: string, workflowId?: number) {
    await subscribe(owner, repo, workflowId);
  }

  if (loading) {
    return <div>Loading repositories...</div>;
  }

  return (
    <div>
      <div style={{ marginBottom: '20px' }}>
        {repos.slice(0, 10).map((repo) => (
          <div
            key={repo.id}
            style={{
              padding: '10px',
              marginBottom: '10px',
              border: '1px solid #ddd',
              borderRadius: '4px',
              cursor: 'pointer',
            }}
            onClick={() => setSelectedRepo(repo)}
          >
            <div style={{ fontWeight: 'bold' }}>{repo.full_name}</div>
            <div style={{ fontSize: '12px', color: '#666' }}>
              {repo.private ? 'Private' : 'Public'}
            </div>
            {isSubscribed(repo.owner.login, repo.name) && (
              <div style={{ fontSize: '12px', color: 'green', marginTop: '5px' }}>
                Subscribed
              </div>
            )}
          </div>
        ))}
      </div>

      {selectedRepo && (
        <div
          style={{
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            backgroundColor: 'white',
            padding: '20px',
            border: '1px solid #ddd',
            borderRadius: '8px',
            boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
            maxWidth: '500px',
            width: '90%',
            zIndex: 1000,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '15px' }}>
            <h3>{selectedRepo.full_name}</h3>
            <button onClick={() => setSelectedRepo(null)}>×</button>
          </div>

          <div style={{ marginBottom: '15px' }}>
            <button
              onClick={() =>
                handleSubscribe(selectedRepo.owner.login, selectedRepo.name)
              }
              disabled={isSubscribed(selectedRepo.owner.login, selectedRepo.name)}
              style={{
                width: '100%',
                padding: '10px',
                marginBottom: '10px',
                backgroundColor: isSubscribed(selectedRepo.owner.login, selectedRepo.name)
                  ? '#ccc'
                  : '#28a745',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: isSubscribed(selectedRepo.owner.login, selectedRepo.name)
                  ? 'not-allowed'
                  : 'pointer',
              }}
            >
              Subscribe to all workflows
            </button>
          </div>

          <div>
            <h4>Workflows:</h4>
            {workflows.length === 0 ? (
              <div>Loading workflows...</div>
            ) : (
              workflows.map((workflow) => (
                <div
                  key={workflow.id}
                  style={{
                    padding: '10px',
                    marginBottom: '5px',
                    border: '1px solid #eee',
                    borderRadius: '4px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  }}
                >
                  <span>{workflow.name}</span>
                  <button
                    onClick={() =>
                      handleSubscribe(
                        selectedRepo.owner.login,
                        selectedRepo.name,
                        workflow.id,
                      )
                    }
                    disabled={isSubscribed(
                      selectedRepo.owner.login,
                      selectedRepo.name,
                      workflow.id,
                    )}
                    style={{
                      padding: '5px 10px',
                      fontSize: '12px',
                      backgroundColor: isSubscribed(
                        selectedRepo.owner.login,
                        selectedRepo.name,
                        workflow.id,
                      )
                        ? '#ccc'
                        : '#007bff',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: isSubscribed(
                        selectedRepo.owner.login,
                        selectedRepo.name,
                        workflow.id,
                      )
                        ? 'not-allowed'
                        : 'pointer',
                    }}
                  >
                    {isSubscribed(
                      selectedRepo.owner.login,
                      selectedRepo.name,
                      workflow.id,
                    )
                      ? 'Subscribed'
                      : 'Subscribe'}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

