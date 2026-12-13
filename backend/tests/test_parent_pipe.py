from supervisor.manager import Supervisor

def test_worker_exits_on_parent_pipe_close(tmp_path):
    supervisor = Supervisor(tmp_path, "workspace-a")
    try:
        supervisor.start("inventory")
        child = supervisor.children["inventory"].process
        child.stdin.close()
        assert child.wait(timeout=15) == 0
    finally:
        supervisor.close()
