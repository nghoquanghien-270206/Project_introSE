"""Root shim for test runner backward compatibility."""
from tests.test_auth import *  # noqa: F401, F403
import unittest

if __name__ == "__main__":
    unittest.main()
